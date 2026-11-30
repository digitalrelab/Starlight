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
  Schema.NonEmptyString.annotate({ description: `${description} Max ${limit} characters.` }).check(
    Schema.isMaxLength(limit),
    Schema.makeFilter(
      (words) => !CODE.test(words) || "Use everyday words, without code or names of code files",
    ),
  );

const several = <A>(description: string, item: Schema.Codec<A, unknown>, limit: number) =>
  Schema.Array(item)
    .annotate({ description: `${description} 2 to ${limit}.` })
    .check(Schema.isMinLength(2), Schema.isMaxLength(limit));

const Scene = Schema.Struct({
  icon: ResultIcon.annotate({
    description: "“problem” is only for something wrong.",
  }),
  title: Words("What people see or what happens.", 40),
  detail: Schema.optionalKey(Words("Only if needed.", 70)),
});

const Question = Schema.Struct({
  text: Words("One question.", 140),
  options: several("Possible answers.", Words("Like “Keep them”.", 30), MAX_OPTIONS).check(Schema.isUnique()),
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
        message: `This command didn't start and finish after your last change: ${command}\n\n${
          recorded.length === 0
            ? "Run your checks, then share again."
            : `Copy one of these exactly, or run your check again:\n${listed(recorded)}`
        }`,
      });
    }
    if (run.output === null) {
      return yield* new ToolFailed({
        message: `Checks can't run in the background: ${command}`,
      });
    }
    if (proven.some((check) => check.command === run.command)) {
      return yield* new ToolFailed({
        message: `Each check needs a different command. Combine or change the ones that use: ${command}`,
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
      message: `These finished after your checks started. Run your checks again, then share before running anything else:\n${listed(later)}`,
    });
  }
  return proven;
});

export const makeResultTools = Effect.gen(function* () {
  const projects = yield* Projects;

  return [
    tool(
      "share_result",
      "Show the user your result, once, after your last check. Use words a 10-year-old knows: “You get a message when there's nothing to save”, not “Empty data is rejected”. Only links and check commands can include code or names of code files. Include only the visual that shows the most: page, picture, beforeAfter, steps or numbers.",
      Schema.Struct({
        title: Words("What's different now, backed by your checks, like “Your page is ready”.", 80),
        page: Schema.optionalKey(
          Schema.NonEmptyString.annotate({
            description: "A link to an HTML file in the project.",
          }),
        ),
        picture: Schema.optionalKey(
          Schema.Struct({
            link: Schema.NonEmptyString.annotate({
              description: "A link to an image of the real result in the project.",
            }),
            description: Words("For people who can't see it.", 140),
          }),
        ),
        beforeAfter: Schema.optionalKey(
          Schema.Struct({ before: Scene, now: Scene }).annotate({
            description: "Best for fixes and changes. If many things changed the same way, show one.",
          }),
        ),
        steps: Schema.optionalKey(
          several("What happens now, in order. Best for something new.", Scene, MAX_ITEMS),
        ),
        numbers: Schema.optionalKey(
          several(
            "Measured by your checks, in one unit, oldest first.",
            Schema.Struct({
              label: Words("Like “Before”.", 30),
              value: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)),
              unit: Words("Like “seconds”.", 20),
            }),
            MAX_ITEMS,
          ),
        ),
        checks: Schema.Array(
          Schema.Struct({
            tried: Words("What you tried, not how it went, like “Saved an empty list”.", 80),
            happened: Words("How it went, like “It showed a message and saved nothing.”", 160),
            command: Schema.NonEmptyString.annotate({
              description: "The exact command you ran, not in the background. Different for each check.",
            }),
          }),
        ).annotate({
          description:
            "Run these after everything else, and include any that fail. Commands that end in an error fail, so to check that something is refused, run one that succeeds only if it's refused for the right reason.",
        }),
        notChecked: Schema.Array(
          Words(
            "Important things you couldn't test, like “on a phone”. No notes, reasons or next steps.",
            60,
          ),
        ),
        question: Schema.optionalKey(
          Question.annotate({
            description: "Only if you can't go on without the user's decision. Put the safest option first.",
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
            "The user can see this. Only add what it leaves out that they need to know or do. If there's nothing, stop here.",
          );
        }),
      "Result",
    ),
  ];
});
