import { type AgentCommand, ProcessKind, type StartedStep } from "@starlight/contracts";
import { Effect, Option, Schema } from "effect";
import { Approvals } from "#agent-access/approvals.ts";
import { CommandShell, CurrentActor } from "#ports.ts";
import { Processes, type ProcessSnapshot, type ProcessStatus } from "#processes.ts";
import {
  COMMAND_TIMEOUT,
  Directory,
  makeDirectoryFor,
  quoted,
  refused,
  reportOf,
  sectionOf,
} from "./command.ts";
import { SECRET_HANDLING, SecretRequest } from "./secret-request.ts";
import { type AgentChat, phrase, plain, text, tool, ToolFailed } from "./tool.ts";

const ProcessId = Schema.String.annotate({ description: "The process's ID." });

const portOf = ({ status }: ProcessSnapshot, requested: number | undefined) => {
  const ports = status._tag === "Running" ? status.ports : [];
  const port = requested ?? (ports.length === 1 ? ports[0] : undefined);
  if (port !== undefined && ports.includes(port)) return Effect.succeed(port);
  const message =
    ports.length === 0
      ? "This process has no open ports."
      : `Choose one of this process's open ports: ${ports.join(", ")}.`;
  return Effect.fail(new ToolFailed({ message }));
};

const statusText = (status: ProcessStatus) => {
  switch (status._tag) {
    case "Running":
      return status.ports.length === 0
        ? "Running, with no open ports found yet."
        : `Running, with these ports open: ${status.ports.join(", ")}.`;
    case "Stopping":
      return "Stopping.";
    case "Stopped":
      return status.by === "User" ? "Stopped by the user." : "Stopped by you.";
    case "Finished":
      return "Finished by itself.";
    case "Failed":
      return status.message;
  }
};

const summaryOf = ({ id, name, command, directory, status }: ProcessSnapshot) =>
  [`${name} (ID: ${id})`, statusText(status), `Command: ${command}`, `Folder: ${directory}`].join("\n");

const processReport = (process: ProcessSnapshot) =>
  [summaryOf(process), ...sectionOf("Output", process.output())].join("\n\n");

export const makeProcessTools = Effect.gen(function* () {
  const approvals = yield* Approvals;
  const processes = yield* Processes;
  const shell = yield* CommandShell;
  const directoryFor = yield* makeDirectoryFor;

  const find = (chat: AgentChat, id: string) =>
    Effect.fromNullishOr(processes.find(chat.id, id)).pipe(
      Effect.mapError(
        () => new ToolFailed({ message: "There's no process with this ID. Find it with get_processes." }),
      ),
    );

  const nameOf = (chat: AgentChat, id: string) => plain(processes.find(chat.id, id)?.name ?? "a process");

  const approve = Effect.fnUntraced(function* (
    chat: AgentChat,
    command: AgentCommand,
    secretRequest: typeof SecretRequest.Type | undefined,
    step: StartedStep | null,
  ) {
    if (!secretRequest) {
      if (!(yield* approvals.request(chat.id, command, step))) return yield* refused;
      return {};
    }
    const action = { ...command, ...secretRequest, _tag: "SecretCommand" } as const;
    const granted = yield* approvals.requestSecrets(chat.id, action, step);
    return Option.isSome(granted) ? granted.value : yield* refused;
  });

  return [
    tool(
      "start_process",
      `Start a server, or a task that could take over ${COMMAND_TIMEOUT}. The user can see its output and stop it. It can keep running after your reply, but stops if the chat is deleted or Starlight quits. Don't wait for a task: end your reply, and Starlight tells you when it ends. Check get_processes first to avoid duplicates. If the user stopped it, only restart it if they ask. Runs in ${shell.name} without the user's startup files or any input. Keep it in the foreground: when it exits, Starlight stops anything it left running. For secrets, use secretRequest. ${SECRET_HANDLING}`,
      Schema.Struct({
        kind: ProcessKind.annotate({
          description:
            "“server” if it runs until it's stopped, like a dev server, database or file watcher. “task” if it ends by itself, like a build or test run.",
        }),
        name: Schema.NonEmptyString.annotate({
          description: "A short name the user will recognize, like “Dev server”.",
        }),
        command: Schema.NonEmptyString.annotate({
          description: "The command. Never put a secret here: read it from its environment variable.",
        }),
        directory: Directory,
        secretRequest: Schema.optionalKey(
          SecretRequest.annotate({ description: "The secrets to ask the user for, if it needs any." }),
        ),
      }),
      (_chat, { name }) => Effect.succeed(phrase("Start", plain(name))),
      (chat, { kind, name, command, secretRequest, ...input }, step) =>
        Effect.gen(function* () {
          const directory = yield* directoryFor(chat, step, input.directory);
          const env = yield* approve(chat, { _tag: "Command", command, directory }, secretRequest, step);
          const started = yield* processes.start(chat.id, { kind, name, command, directory, env });
          return text(processReport(started), started.status._tag === "Failed");
        }),
      "Command",
    ),
    tool(
      "get_processes",
      "List this chat's processes, or get one's status, open ports and latest output.",
      Schema.Struct({
        id: Schema.optionalKey(
          Schema.String.annotate({ description: "The process's ID. Leave it out to list them all." }),
        ),
      }),
      (chat, { id }) =>
        Effect.succeed(id === undefined ? phrase("List", "processes") : phrase("Check", nameOf(chat, id))),
      (chat, { id }) =>
        Effect.gen(function* () {
          yield* processes.refreshPorts;
          if (id !== undefined) return text(processReport(yield* find(chat, id)));
          const all = processes.list(chat.id);
          return text(all.length === 0 ? "No processes." : all.map(summaryOf).join("\n\n"));
        }),
    ),
    tool(
      "request_process",
      "Check a server by sending a GET request to one of its open ports, without following redirects. Your own commands may not reach it. The user may be asked first if any process in this chat has secrets.",
      Schema.Struct({
        id: ProcessId,
        port: Schema.optionalKey(
          Schema.Int.annotate({
            description: "One of its open ports. Leave it out if it has only one.",
          }),
        ),
        path: Schema.String.annotate({ description: "The path to request, like /api/items?page=2." }).check(
          Schema.isPattern(/^\/[!-~]*$/),
        ),
        forUser: Schema.Boolean.annotate({
          description: "True if this page is meant for the user's browser, not a desktop or mobile app.",
        }),
      }),
      (chat, { id }) => Effect.succeed(phrase("Check", nameOf(chat, id))),
      (chat, { id, path, forUser, ...input }, step) =>
        Effect.gen(function* () {
          const directory = yield* directoryFor(chat, step);
          yield* processes.refreshPorts;
          const port = yield* portOf(yield* find(chat, id), input.port);
          const command = `curl ${quoted(`http://localhost:${port}${path}`)}`;
          const action: AgentCommand = { _tag: "Command", command, directory };
          const allowed = processes.list(chat.id).some(({ holdsSecrets }) => holdsSecrets)
            ? yield* approvals.request(chat.id, action, step)
            : yield* approvals.requestUnprompted(chat.id, action, "ProcessRequest", step);
          if (!allowed) return yield* refused;
          return reportOf(yield* processes.request(chat.id, id, { port, path }, forUser));
        }),
    ),
    tool(
      "stop_process",
      "Stop one of this chat's processes and everything it started.",
      Schema.Struct({ id: ProcessId }),
      (chat, { id }) => Effect.succeed(phrase("Stop", nameOf(chat, id))),
      (chat, { id }, step) =>
        Effect.gen(function* () {
          if (!(yield* approvals.allowsChanges(chat.id, step))) return yield* refused;
          yield* find(chat, id);
          yield* Effect.provideService(processes.stop(chat.id, id), CurrentActor, {
            _tag: "Agent",
            id: chat.provider,
          });
          return text(summaryOf(yield* find(chat, id)));
        }),
      "Command",
    ),
  ];
});
