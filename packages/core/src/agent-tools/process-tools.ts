import { Effect, Schema } from "effect";
import { Approvals } from "#agent-access/approvals.ts";
import { CurrentActor } from "#ports.ts";
import { Processes, type ProcessStatus, type TrackedProcess } from "#processes.ts";
import { Directory, directoryFor, refused, sectionOf } from "./command.ts";
import { type AgentChat, phrase, plain, text, tool, ToolFailed } from "./tool.ts";

const Id = Schema.String.annotate({ description: "The process's ID." });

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

const summaryOf = ({ id, name, command, directory, status }: TrackedProcess) =>
  [`${name} (ID: ${id})`, statusText(status), `Command: ${command}`, `Folder: ${directory}`].join("\n");

const reportOf = (process: TrackedProcess) =>
  [summaryOf(process), ...sectionOf("Output", process.output, [])].join("\n\n");

export const makeProcessTools = Effect.gen(function* () {
  const approvals = yield* Approvals;
  const processes = yield* Processes;

  const find = (chat: AgentChat, id: string) =>
    Effect.fromNullishOr(processes.find(chat.id, id)).pipe(
      Effect.mapError(
        () => new ToolFailed({ message: "There's no process with this ID. Find it with get_processes." }),
      ),
    );

  const nameOf = (chat: AgentChat, id: string) => plain(processes.find(chat.id, id)?.name ?? "a process");

  return [
    tool(
      "start_process",
      "Start a command that keeps running, like a dev server or watcher. The user sees it beside the chat with its open ports and output, and can stop it there. It keeps running after your reply, until you or the user stops it, the chat is deleted or Starlight quits. Check get_processes first, so you don't start the same thing twice. If the user stopped it, only start it again if they ask. The command runs in zsh without the user's startup files or any input. Keep it in the foreground: when it exits, Starlight stops anything it left running.",
      Schema.Struct({
        name: Schema.NonEmptyString.annotate({
          description: "A short name the user will recognize, like “Dev server”.",
        }),
        command: Schema.NonEmptyString,
        directory: Directory,
      }),
      (_chat, { name }) => Effect.succeed(phrase("Start", plain(name))),
      (chat, { name, command, ...input }, stepId) =>
        Effect.gen(function* () {
          const directory = yield* directoryFor(chat, input.directory);
          if (!(yield* approvals.request(chat.id, { _tag: "Command", command, directory }, stepId)))
            return yield* refused;
          const id = yield* processes.start(chat.id, { name, command, directory });
          yield* processes.whenReady(chat.id, id);
          const started = yield* find(chat, id);
          return text(reportOf(started), started.status._tag === "Failed");
        }),
      "Command",
    ),
    tool(
      "get_processes",
      "List the processes started with start_process in this chat, or get one's status, open ports and latest output.",
      Schema.Struct({
        id: Schema.optionalKey(
          Id.annotate({ description: "The process's ID. Leave it out to list them all." }),
        ),
      }),
      (chat, { id }) =>
        Effect.succeed(id === undefined ? phrase("List", "processes") : phrase("Check", nameOf(chat, id))),
      (chat, { id }) =>
        Effect.gen(function* () {
          yield* processes.refresh;
          if (id !== undefined) return text(reportOf(yield* find(chat, id)));
          const all = processes.all(chat.id);
          return text(all.length === 0 ? "No processes." : all.map(summaryOf).join("\n\n"));
        }),
    ),
    tool(
      "stop_process",
      "Stop a process started with start_process in this chat, and everything it started.",
      Schema.Struct({ id: Id }),
      (chat, { id }) => Effect.succeed(phrase("Stop", nameOf(chat, id))),
      (chat, { id }) =>
        Effect.gen(function* () {
          yield* directoryFor(chat, undefined);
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
