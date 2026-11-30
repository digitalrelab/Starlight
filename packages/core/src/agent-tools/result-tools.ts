import { entryName, type EntryRef, fileKindOf, type ResultCheck, ResultIcon } from "@starlight/contracts";
import { Effect, Schema } from "effect";
import { Projects } from "#projects.ts";
import type { RecordedCommand, TurnRecord } from "#turn-record.ts";
import { phrase, refOfLink, text, tool, ToolFailed } from "./tool.ts";

const OUTPUT_LIMIT = 4000;
const MAX_OPTIONS = 3;
const MAX_ITEMS = 4;
const VISUALS = ["page", "picture", "beforeAfter", "steps", "numbers"] as const;
const CODE =
  /[`{}]|<\/?[a-z]|=>|\w\(\)|--\w|\w_\w|\w\.(?:[cm]?[jt]sx?|json|py|rb|go|rs|java|css|sh|ya?ml|sql|toml)\b/i;

const Words = (description: string, limit: number) =>
  Schema.NonEmptyString.annotate({ description: `${description} Up to ${limit} characters.` }).check(
    Schema.isMaxLength(limit),
    Schema.makeFilter(
      (words) => !CODE.test(words) || "Use everyday words, without code or names of code files",
    ),
  );

const several = <A>(description: string, item: Schema.Codec<A, unknown>, limit: number) =>
  Schema.Array(item)
    .annotate({ description: `${description} Include 2 to ${limit}.` })
    .check(Schema.isMinLength(2), Schema.isMaxLength(limit));

const Scene = Schema.Struct({
  icon: ResultIcon.annotate({
    description: "The picture that best shows this. Use “problem” only for something wrong.",
  }),
  title: Words("What the user sees or what happens, in a few words.", 40),
  detail: Schema.optionalKey(Words("A little more, only if it's needed.", 70)),
});

const Question = Schema.Struct({
  text: Words("One short question.", 140),
  options: several(
    "Different answers to choose from.",
    Words("A short answer, like “Keep them”.", 30),
    MAX_OPTIONS,
  ).check(Schema.isUnique()),
});

const listed = (commands: ReadonlyArray<RecordedCommand>) =>
  commands.map(({ command }) => `- ${command}`).join("\n");

const isPage = (ref: EntryRef) => /\.html?$/i.test(entryName(ref));

const isImage = (ref: EntryRef) => fileKindOf(entryName(ref)) === "image";

const tail = (output: string) => {
  const trimmed = output.trim();
  return trimmed.length > OUTPUT_LIMIT ? `…${trimmed.slice(1 - OUTPUT_LIMIT)}` : trimmed;
};

const prove = Effect.fnUntraced(function* (
  record: TurnRecord,
  checks: ReadonlyArray<Record<"tried" | "happened" | "command", string>>,
) {
  const recorded = record.commandsSinceChange();
  const proven: Array<ResultCheck> = [];
  let checkedFrom = Infinity;
  for (const { tried, happened, command } of checks) {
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
    if (proven.some((check) => check.command === run.command)) {
      return yield* new ToolFailed({
        message: `More than one check uses this command. Combine them into one check, or run a different command for each: ${command}`,
      });
    }
    checkedFrom = Math.min(checkedFrom, run.started);
    proven.push({
      summary: tried,
      explanation: happened,
      command: run.command,
      output: tail(run.output),
      outcome: run.failed ? "failed" : "passed",
    });
  }
  const later = record
    .commandsFinishedAfter(checkedFrom)
    .filter(({ command }) => !proven.some((check) => check.command === command));
  if (later.length > 0) {
    return yield* new ToolFailed({
      message: `These commands finished after your checks started, so they may have changed something:\n${listed(later)}\n\nRun your checks again, then share the result without running anything else.`,
    });
  }
  return proven;
});

export const makeResultTools = Effect.gen(function* () {
  const projects = yield* Projects;

  return [
    tool(
      "share_result",
      "Show the user the result of your work, after you've checked it. Write it for someone who has never coded, using words a 10-year-old would know. Describe only what they can see and do. Except in links and check commands, don't include code, commands or names of code files. Say “You now get a message when there's nothing to save”, not “Empty source data is rejected and existing files are left intact”. Include exactly one visual: page, picture, beforeAfter, steps or numbers. Choose the one that shows the most, and don't repeat it in words. Use this once, at the end.",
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
          several(
            "What happens now, in order. Best for something new that takes a few steps.",
            Scene,
            MAX_ITEMS,
          ),
        ),
        numbers: Schema.optionalKey(
          several(
            "Numbers you measured with your checks, in the same unit, with the oldest first.",
            Schema.Struct({
              label: Words("What was measured, like “Before”.", 30),
              value: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)),
              unit: Words("The unit, like “seconds”. Use the same one for every number.", 20),
            }),
            MAX_ITEMS,
          ),
        ),
        checks: Schema.Array(
          Schema.Struct({
            tried: Words(
              "What you tried, starting with a verb in the past tense, like “Saved an empty list”. Don't say how it went.",
              80,
            ),
            happened: Words(
              "What happened when you tried it, like “It showed a message and didn't save a file.” Never say what the check is for, like “Checks that…”.",
              160,
            ),
            command: Schema.NonEmptyString.annotate({
              description:
                "The exact command you ran for this check, after your last change. Each check needs a different command. Don't run it in the background.",
            }),
          }),
        ).annotate({
          description:
            "Checks you ran in this reply, after everything else: what you changed, and that normal use still works. Starlight adds each one's real output and how it ended. Include checks that failed. A command that ends in an error counts as failed, so to check that something is refused, run a command that succeeds only when it's refused for the right reason.",
        }),
        notChecked: Schema.Array(
          Words(
            "Something that matters but you couldn't test, as a few words that follow “Not checked:”, like “on a phone”. If you can test it, do that instead. Don't include advice, reasons, next steps or things you already know.",
            60,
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
          const fileOf = (link: string, isExpected: (ref: EntryRef) => boolean, expected: string) =>
            refOfLink(link, (path) => projects.resolvePath(workingProjectId, path)).pipe(
              Effect.filterOrFail(isExpected, () => new ToolFailed({ message: `Not ${expected}: ${link}` })),
            );
          const proven = yield* prove(record, checks);
          record.share(stepId, {
            ...result,
            ...(page !== undefined && { page: yield* fileOf(page, isPage, "an HTML file") }),
            ...(picture && {
              picture: {
                ref: yield* fileOf(picture.link, isImage, "an image"),
                description: picture.description,
              },
            }),
            checks: proven,
          });
          return text(
            "The user can see the result, so don't repeat any of it. If it leaves out something they need to know or do, write only that, in one or two sentences. Otherwise, end your reply without writing anything else.",
          );
        }),
      "Result",
    ),
  ];
});
