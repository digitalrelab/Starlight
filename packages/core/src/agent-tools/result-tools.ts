import { entryName, fileKindOf, type ResultCheck, ResultIcon } from "@starlight/contracts";
import { Effect, Schema } from "effect";
import { Projects } from "#projects.ts";
import type { RecordedCommand } from "#turn-record.ts";
import { phrase, refOfLink, text, tool, ToolFailed } from "./tool.ts";

const OUTPUT_LIMIT = 4000;
const MAX_OPTIONS = 3;
const PAGE = /\.html?$/i;

const VISUALS = ["page", "picture", "beforeAfter", "steps", "numbers"] as const;
const MIN_ITEMS = 2;
const MAX_ITEMS = 4;
const CODE =
  /[`{}]|<\/?[a-z]|=>|\w\(\)|--\w|\w_\w|\w\.(?:[cm]?[jt]sx?|json|py|rb|go|rs|java|css|sh|ya?ml|sql|toml)\b/i;

const Words = (description: string, limit: number) =>
  Schema.NonEmptyString.check(
    Schema.isMaxLength(limit),
    Schema.makeFilter(
      (words) => !CODE.test(words) || "Use everyday words, without code or names of code files",
    ),
  ).annotate({ description });

const several = (items: ReadonlyArray<unknown>) =>
  (items.length >= MIN_ITEMS && items.length <= MAX_ITEMS) || `Include ${MIN_ITEMS} to ${MAX_ITEMS}`;

const Scene = Schema.Struct({
  icon: ResultIcon.annotate({
    description: "The picture that best shows this. Use “problem” only for something wrong.",
  }),
  title: Words("What the user sees or what happens, in a few words.", 40),
  detail: Schema.optionalKey(Words("A little more, only if it's needed.", 70)),
});

const Question = Schema.Struct({
  text: Words("One short question.", 140),
  options: Schema.Array(Words("A short answer, like “Keep them”.", 30)).check(
    Schema.makeFilter(
      (options) =>
        (options.length > 1 && options.length <= MAX_OPTIONS && new Set(options).size === options.length) ||
        `Expected 2 to ${MAX_OPTIONS} different options`,
    ),
  ),
});

const listed = (commands: ReadonlyArray<RecordedCommand>) =>
  commands.map(({ command }) => `- ${command}`).join("\n");

const tail = (output: string) => {
  const trimmed = output.trim();
  return trimmed.length > OUTPUT_LIMIT ? `…${trimmed.slice(1 - OUTPUT_LIMIT)}` : trimmed;
};

export const makeResultTools = Effect.gen(function* () {
  const projects = yield* Projects;

  return [
    tool(
      "share_result",
      "Show the user the result of your work, after you've checked it. Write it for someone who has never coded, using words a 10-year-old would know. Describe only what they can see and do. Say “You now get a message when there's nothing to save”, not “Empty source data is rejected and existing files are left intact”. Include exactly one visual: page, picture, beforeAfter, steps or numbers. Choose the one that shows the most, and don't repeat it in words. Use this once, at the end.",
      Schema.Struct({
        title: Words(
          "What's different for the user now, as one short, complete sentence without a full stop, like “Your page is ready”. Only say what your checks support.",
          80,
        ),
        page: Schema.optionalKey(
          Schema.NonEmptyString.annotate({
            description:
              "A link to an HTML file in the project, when the result is a page. Starlight shows it.",
          }),
        ),
        picture: Schema.optionalKey(
          Schema.Struct({
            link: Schema.NonEmptyString.annotate({
              description: "A link to an image in the project that shows the real result, like a screenshot.",
            }),
            description: Words("What the image shows, for people who can't see it.", 140),
          }),
        ),
        beforeAfter: Schema.optionalKey(
          Schema.Struct({ before: Scene, now: Scene }).annotate({
            description:
              "What happened before and what happens now. Best for fixes and changes. If many things changed the same way, show one.",
          }),
        ),
        steps: Schema.optionalKey(
          Schema.Array(Scene).check(Schema.makeFilter(several)).annotate({
            description: "What happens now, in order. Best for something new that takes a few steps.",
          }),
        ),
        numbers: Schema.optionalKey(
          Schema.Array(
            Schema.Struct({
              label: Words("What was measured, like “Before”.", 30),
              value: Schema.Finite.check(
                Schema.makeFilter((value) => value >= 0 || "Use a number that isn't negative"),
              ),
              unit: Words("The unit, like “seconds”. Use the same one for every number.", 20),
            }),
          )
            .check(Schema.makeFilter(several))
            .annotate({
              description: "Numbers you measured with your checks, in the same unit, with the oldest first.",
            }),
        ),
        checks: Schema.Array(
          Schema.Struct({
            summary: Words(
              "What you tried, starting with a verb in the past tense, like “Saved an empty list”. Don't say how it went.",
              80,
            ),
            explanation: Words(
              "What happened when you tried it, like “It showed a message and didn't save a file.” Never say what the check is for, like “Checks that…”.",
              160,
            ),
            command: Schema.NonEmptyString.annotate({
              description:
                "The exact command you ran for this check, after your last change. Don't run it in the background.",
            }),
          }),
        ).annotate({
          description:
            "Checks you ran in this reply, after everything else: what you changed, and that normal use still works. Starlight adds each one's real output and how it ended. Include checks that failed. A command that ends in an error counts as failed, so to check that something is refused, run a command that succeeds only when it's refused for the right reason.",
        }),
        notChecked: Schema.Array(
          Words(
            "Something that matters but you couldn't check, as a few words that follow “Not checked:”, like “on a phone”. If you can check it, do that instead.",
            80,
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
        Schema.makeFilter(
          (result) =>
            VISUALS.filter((visual) => result[visual] !== undefined).length === 1 ||
            `Include exactly one visual: ${VISUALS.join(", ")}`,
        ),
      ),
      () => Effect.succeed(phrase("Create", "the result")),
      ({ workingProjectId, record }, { checks, page, picture, ...result }, stepId) =>
        Effect.gen(function* () {
          if (stepId === null)
            return yield* new ToolFailed({ message: "Results can't be shared right now." });
          const recorded = record.commandsSinceChange();
          const proven: Array<ResultCheck> = [];
          let checkedFrom = Infinity;
          for (const { summary, explanation, command } of checks) {
            const run = recorded.findLast((candidate) => candidate.command === command.trim());
            if (!run) {
              return yield* new ToolFailed({
                message: `Starlight didn't record this command since your last change: ${command}\n\n${
                  recorded.length === 0
                    ? "Run your checks, then share the result again."
                    : `Use one of these exactly as written, or run your check again:\n${listed(recorded)}`
                }`,
              });
            }
            if (run.output === null) {
              return yield* new ToolFailed({
                message: `This command is running in the background, so it can't be a check. Run it normally: ${command}`,
              });
            }
            checkedFrom = Math.min(checkedFrom, run.started);
            proven.push({
              summary,
              explanation,
              command: run.command,
              output: tail(run.output),
              outcome: run.failed ? "failed" : "passed",
            });
          }
          const later = recorded.filter(
            ({ command, finished }) =>
              finished > checkedFrom && !proven.some((check) => check.command === command),
          );
          if (later.length > 0) {
            return yield* new ToolFailed({
              message: `These commands finished after your checks started, so they may have changed something:\n${listed(later)}\n\nRun your checks again, then share the result without running anything else.`,
            });
          }
          const find = (link: string) =>
            refOfLink(link, (path) => projects.resolvePath(workingProjectId, path));
          const shownPage = page === undefined ? undefined : yield* find(page);
          if (shownPage && !PAGE.test(shownPage.id))
            return yield* new ToolFailed({ message: `Not an HTML file: ${page}` });
          const shownPicture = picture && {
            ref: yield* find(picture.link),
            description: picture.description,
          };
          if (shownPicture && fileKindOf(entryName(shownPicture.ref)) !== "image")
            return yield* new ToolFailed({ message: `Not an image: ${picture?.link}` });
          record.share(stepId, {
            ...result,
            ...(shownPage && { page: shownPage }),
            ...(shownPicture && { picture: shownPicture }),
            checks: proven,
          });
          return text("The user can see the result. End your reply here.");
        }),
      "Result",
    ),
  ];
});
