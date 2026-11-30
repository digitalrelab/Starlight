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

const PLAIN = /^[\w./:@,+-][\w./:@,+=-]*$/;

export const quoted = (word: string) => (PLAIN.test(word) ? word : `'${word.replaceAll("'", "'\\''")}'`);

export const refused = new ToolFailed({ message: "This wasn't allowed." });

export const sectionOf = (title: string, output: CommandOutput, secrets: ReadonlyArray<string> = []) => {
  if (output.text === "") return [];
  return [`${title}${output.startCut ? " (only the end)" : ""}:\n${hideSecrets(output, secrets)}`];
};

export const reportOf = ({ failure, stdout, stderr }: CommandResult, secrets: ReadonlyArray<string> = []) =>
  text(
    [
      failure ?? "The command finished.",
      ...sectionOf("Output", stdout, secrets),
      ...sectionOf("Error output", stderr, secrets),
    ].join("\n\n"),
    failure !== null,
  );
