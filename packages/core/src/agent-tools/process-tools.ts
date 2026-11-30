import { Effect, Redacted, Schema } from "effect";
import { Approvals } from "#agent-access/approvals.ts";
import { CommandRunner, CurrentActor, type ProcessCommand } from "#ports.ts";
import { Processes, type ProcessSnapshot, type ProcessStatus } from "#processes.ts";
import { COMMAND_TIMEOUT, Directory, directoryFor, quoted, refused, reportOf, sectionOf } from "./command.ts";
import { requestSecretEnv, SECRET_HANDLING, SecretRequest } from "./secret-request.ts";
import { type AgentChat, phrase, plain, text, tool, ToolFailed } from "./tool.ts";

const REQUEST_TIMEOUT = "10 seconds";

const RESPONSE_SUMMARY =
  "\\n\\nStatus: %{http_code}\\nType: %{content_type}\\nRedirects to: %{redirect_url}\\n";

const requestCommand = (port: number, path: string) =>
  `/usr/bin/curl -qgsS --noproxy '*' --write-out ${quoted(RESPONSE_SUMMARY)} ${quoted(`http://localhost:${port}${path}`)}`;

const portOf = ({ status }: ProcessSnapshot, requested: number | undefined) => {
  const ports = status._tag === "Running" ? status.ports : [];
  const port = requested ?? (ports.length === 1 ? ports[0] : undefined);
  return port !== undefined && ports.includes(port)
    ? Effect.succeed(port)
    : Effect.fail(
        new ToolFailed({
          message:
            ports.length === 0
              ? "This process has no open ports."
              : `Choose one of this process's open ports: ${ports.join(", ")}.`,
        }),
      );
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
  const commands = yield* CommandRunner;
  const processes = yield* Processes;

  const find = (chat: AgentChat, id: string) =>
    Effect.fromNullishOr(processes.find(chat.id, id)).pipe(
      Effect.mapError(
        () => new ToolFailed({ message: "There's no process with this ID. Find it with get_processes." }),
      ),
    );

  const nameOf = (chat: AgentChat, id: string) => plain(processes.find(chat.id, id)?.name ?? "a process");

  const approve = Effect.fnUntraced(function* (
    chat: AgentChat,
    command: Omit<ProcessCommand, "env">,
    secretRequest: typeof SecretRequest.Type | undefined,
    stepId: string | null,
  ) {
    if (secretRequest) return yield* requestSecretEnv(approvals, chat, command, secretRequest, stepId);
    if (!(yield* approvals.request(chat.id, { _tag: "Command", ...command }, stepId))) return yield* refused;
    return {};
  });

  return [
    tool(
      "start_process",
      `Start a command that keeps running, like a dev server or watcher, or that could take over ${COMMAND_TIMEOUT}, like a long build, even if it needs secrets. The user sees it beside the chat with its open ports and output, and can stop it there. It keeps running after your reply, until you or the user stops it, the chat is deleted or Starlight quits. Check get_processes first, so you don't start the same thing twice. If the user stopped it, only start it again if they ask. The command runs in zsh without the user's startup files or any input. Keep it in the foreground: when it exits, Starlight stops anything it left running. If it needs secrets, use secretRequest. ${SECRET_HANDLING}`,
      Schema.Struct({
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
      (chat, { name, command, secretRequest, ...input }, stepId) =>
        Effect.gen(function* () {
          const directory = yield* directoryFor(chat, input.directory);
          const env = yield* approve(chat, { command, directory }, secretRequest, stepId);
          const started = yield* processes.start(chat.id, { name, command, directory, env });
          return text(processReport(started), started.status._tag === "Failed");
        }),
      "Command",
    ),
    tool(
      "get_processes",
      "List the processes started with start_process in this chat, or get one's status, open ports and latest output.",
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
      "Check that a server started with start_process works. Starlight sends a GET request to one of its open ports and returns the response, without following redirects. Your own commands may not be able to connect to it. If the server has secrets, the user may be asked first.",
      Schema.Struct({
        id: Schema.String.annotate({ description: "The process's ID." }),
        port: Schema.optionalKey(
          Schema.Int.annotate({
            description: "One of its open ports. Leave it out if it has only one.",
          }),
        ),
        path: Schema.String.annotate({ description: "The path to request, like /api/items?page=2." }).check(
          Schema.isPattern(/^\/[!-~]*$/),
        ),
      }),
      (chat, { id }) => Effect.succeed(phrase("Check", nameOf(chat, id))),
      (chat, { id, path, ...input }, stepId) =>
        Effect.gen(function* () {
          const directory = yield* directoryFor(chat, undefined);
          yield* processes.refreshPorts;
          const process = yield* find(chat, id);
          const command = requestCommand(yield* portOf(process, input.port), path);
          const action = { _tag: "Command", command, directory } as const;
          const allowed =
            process.secrets.length > 0
              ? yield* approvals.request(chat.id, action, stepId)
              : yield* approvals.requestUnprompted(chat.id, action, "ProcessRequest");
          if (!allowed) return yield* refused;
          const result = yield* commands.run({ command, directory, env: {}, timeout: REQUEST_TIMEOUT });
          return reportOf(result, process.secrets.map(Redacted.value));
        }),
    ),
    tool(
      "stop_process",
      "Stop a process started with start_process in this chat, and everything it started.",
      Schema.Struct({ id: Schema.String.annotate({ description: "The process's ID." }) }),
      (chat, { id }) => Effect.succeed(phrase("Stop", nameOf(chat, id))),
      (chat, { id }) =>
        Effect.gen(function* () {
          if ((yield* approvals.access) === "read") return yield* refused;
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
