import { Effect, Option, Schema } from "effect";
import type { CommandOutput, CommandResult } from "#ports.ts";
import { hideSecrets } from "./hide-secrets.ts";
import { type AgentChat, text, ToolFailed } from "./tool.ts";

export const COMMAND_TIMEOUT = "10 minutes";

export const Directory = Schema.optionalKey(
  Schema.String.annotate({
    description: "The full path of the folder to run in. Defaults to the project's first folder.",
  }).check(Schema.isPattern(/^\//)),
);

export const directoryFor = (chat: AgentChat, directory: string | undefined) =>
  Option.match(chat.directory, {
    onNone: () => Effect.fail(new ToolFailed({ message: "You can't run commands in this chat right now." })),
    onSome: (first) => Effect.succeed(directory ?? first),
  });

export const refused = new ToolFailed({ message: "This wasn't allowed." });

const sectionOf = (title: string, output: CommandOutput, secrets: ReadonlyArray<string>) => {
  if (output.text === "") return [];
  return [`${title}${output.startCut ? " (only the end)" : ""}:\n${hideSecrets(output, secrets)}`];
};

const reportOf = ({ failure, stdout, stderr }: CommandResult, secrets: ReadonlyArray<string>) =>
  text(
    [
      failure ?? "The command finished.",
      ...sectionOf("Output", stdout, secrets),
      ...sectionOf("Error output", stderr, secrets),
    ].join("\n\n"),
    failure !== null,
  );

export const runCommand = <E>(
  { record }: AgentChat,
  run: Effect.Effect<CommandResult, E>,
  secrets: ReadonlyArray<string> = [],
) =>
  Effect.sync(record.noteChange).pipe(
    Effect.andThen(run),
    Effect.ensuring(Effect.sync(record.noteChange)),
    Effect.map((result) => reportOf(result, secrets)),
  );
