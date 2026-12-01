import { LocalSource, type StartedStep } from "@starlight/contracts";
import { Effect, Option, Schema } from "effect";
import { hideSecrets } from "#hide-secrets.ts";
import type { CommandOutput, CommandResult } from "#ports.ts";
import { Projects } from "#projects.ts";
import { StepEndings } from "#step-endings.ts";
import { type AgentChat, text, ToolFailed } from "./tool.ts";

export const COMMAND_TIMEOUT = "10 minutes";

export const Directory = Schema.optionalKey(
  Schema.String.annotate({
    description: "The full path of the folder to run in. Defaults to the project's folder.",
  }),
);

export const makeDirectoryFor = Effect.gen(function* () {
  const projects = yield* Projects;
  const stepEndings = yield* StepEndings;
  return Effect.fnUntraced(function* (chat: AgentChat, step: StartedStep | null, requested?: string) {
    if (Option.isNone(chat.directory)) {
      yield* stepEndings.record(chat.id, step, "blocked");
      return yield* new ToolFailed({ message: "You can't run commands in this chat right now." });
    }
    if (requested === undefined) return chat.directory.value;
    const driver = yield* projects.driverFor(LocalSource);
    if (!driver.isFullPath(requested))
      return yield* new ToolFailed({ message: `Not a full path: ${requested}` });
    return requested;
  });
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
