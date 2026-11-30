import type { ResultCheck } from "@starlight/contracts";
import { Effect, Schema } from "effect";
import { Projects } from "#projects.ts";
import type { RecordedCommand } from "#turn-record.ts";
import { phrase, refOfLink, text, tool, ToolFailed } from "./tool.ts";

const OUTPUT_LIMIT = 4000;
const MAX_OPTIONS = 3;
const PAGE = /\.html?$/i;

const Words = (description: string) => Schema.NonEmptyString.annotate({ description });

const Side = Schema.Struct({
  title: Words("What the user sees, in a few words."),
  detail: Schema.optionalKey(Words("One short line of detail.")),
});

const Question = Schema.Struct({
  text: Words("One short question."),
  options: Schema.Array(Words("A short answer, like “Keep them”.")).check(
    Schema.makeFilter(
      (options) =>
        (options.length > 1 && options.length <= MAX_OPTIONS && new Set(options).size === options.length) ||
        `Expected 2 to ${MAX_OPTIONS} different options`,
    ),
  ),
});

const outcomeOf = ({ failed }: RecordedCommand, expectsError: boolean): ResultCheck["outcome"] => {
  if (failed !== expectsError) return "failed";
  return expectsError ? "expectedError" : "passed";
};

const tail = (output: string) => {
  const trimmed = output.trim();
  return trimmed.length > OUTPUT_LIMIT ? `…${trimmed.slice(1 - OUTPUT_LIMIT)}` : trimmed;
};

export const makeResultTools = Effect.gen(function* () {
  const projects = yield* Projects;

  return [
    tool(
      "share_result",
      "Show the user the result of your work, after you've checked it. Write for someone who doesn't read code: say what's different for them, not which files or lines changed. Use at most one of page, beforeAfter and numbers, and only if it helps. Use it once, at the end.",
      Schema.Struct({
        title: Words(
          "What's true now, in one short sentence, like “Empty projects no longer save a blank file”. Only say what your checks support.",
        ),
        summary: Schema.optionalKey(Words("One more short sentence, only if the title needs it.")),
        page: Schema.optionalKey(
          Words(
            "A link to an HTML file in the project, when the result is a page. Starlight shows the page.",
          ),
        ),
        beforeAfter: Schema.optionalKey(
          Schema.Struct({ before: Side, now: Side }).annotate({
            description:
              "What the user saw before and what they see now. Include it whenever something behaves differently, like after a fix. If many things changed the same way, show one.",
          }),
        ),
        numbers: Schema.optionalKey(
          Schema.Array(
            Schema.Struct({
              label: Words("What was measured, like “Before”."),
              value: Schema.Finite,
              unit: Words("The unit, like “ms”. Use the same one for every number."),
            }),
          ).annotate({ description: "Numbers you measured with your checks, in the same unit." }),
        ),
        checks: Schema.Array(
          Schema.Struct({
            summary: Words("What you checked, starting with a verb, like “Exported an empty project”."),
            command: Words("The exact command you ran for this check, since your last edit."),
            expectsError: Schema.optionalKey(
              Schema.Boolean.annotate({
                description:
                  "True only if the command should end with an error, like when it must refuse bad input. The user sees that you expected it.",
              }),
            ),
          }),
        ).annotate({
          description:
            "Checks you ran in this reply: what you changed, and that normal use still works. Starlight adds each one's real output and how it ended. Include checks that failed.",
        }),
        notChecked: Schema.Array(
          Words(
            "Something that matters but you couldn't check, as a few words that follow “Not checked:”, like “on a phone”. If you can check it, do that instead.",
          ),
        ),
        question: Schema.optionalKey(
          Question.annotate({
            description:
              "Only if the user has to decide something before you can go on. Put the safest option first. Don't ask whether the result looks good.",
          }),
        ),
      }).check(
        Schema.makeFilter(
          ({ checks, notChecked }) =>
            checks.length + notChecked.length > 0 || "Include a check, or say what you didn't check",
        ),
      ),
      () => Effect.succeed(phrase("Create", "the result")),
      ({ workingProjectId, record }, { checks, page, ...result }, stepId) =>
        Effect.gen(function* () {
          if (stepId === null)
            return yield* new ToolFailed({ message: "Results can't be shared right now." });
          const recorded = record.commandsSinceEdit();
          const proven: Array<ResultCheck> = [];
          for (const { summary, command, expectsError = false } of checks) {
            const run = recorded.findLast((candidate) => candidate.command === command.trim());
            if (!run) {
              const known = recorded.map((candidate) => `- ${candidate.command}`).join("\n");
              return yield* new ToolFailed({
                message: `Starlight has no record of this command finishing since your last edit: ${command}\n\n${
                  known === ""
                    ? "No commands have finished since then. Run your checks, then share the result again."
                    : `Use one of these exactly as written, or run your check again:\n${known}`
                }`,
              });
            }
            proven.push({
              summary,
              command: run.command,
              output: tail(run.output),
              outcome: outcomeOf(run, expectsError),
            });
          }
          if (page === undefined) {
            record.share(stepId, { ...result, checks: proven });
          } else {
            const ref = yield* refOfLink(page, (path) => projects.resolvePath(workingProjectId, path));
            if (!PAGE.test(ref.id)) return yield* new ToolFailed({ message: `Not an HTML file: ${page}` });
            record.share(stepId, { ...result, page: ref, checks: proven });
          }
          return text("The user can see the result. End your reply here.");
        }),
    ),
  ];
});
