import { colorNamed, type Condition, ItemKind, type RangeField, Trait } from "@starlight/contracts";
import { Array as Arr, Duration, Schema } from "effect";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const startOf = (date: string) => new Date(`${date}T00:00`);

const LocalDate = Schema.String.check(
  Schema.isPattern(DATE),
  Schema.makeFilter(
    (date) => startOf(date).getDate() === Number(date.slice(-2)) || `There's no such date: ${date}`,
  ),
);

const Color = Schema.String.check(
  Schema.makeFilter(
    (color) =>
      colorNamed(color) !== null ||
      `Unknown color: ${color}. Use a common name, like red or navy, or a hex code, like #1a2a5a.`,
  ),
);

const amount = (description: string) =>
  Schema.optionalKey(
    Schema.Struct({
      min: Schema.optionalKey(Schema.Finite),
      max: Schema.optionalKey(Schema.Finite),
    }).annotate({ description }),
  );

const period = (description: string) =>
  Schema.optionalKey(
    Schema.Struct({
      days: Schema.optionalKey(Schema.Finite.annotate({ description: "Only this many days back from now." })),
      since: Schema.optionalKey(
        LocalDate.annotate({ description: "That date or later, written as YYYY-MM-DD." }),
      ),
      before: Schema.optionalKey(
        LocalDate.annotate({ description: "Before that date, written as YYYY-MM-DD." }),
      ),
    }).annotate({ description }),
  );

export const AgentFilters = Schema.Struct({
  kinds: Schema.optionalKey(Schema.NonEmptyArray(ItemKind).annotate({ description: "Any of these kinds." })),
  size: amount("File size in bytes."),
  width: amount("Width of an image or video in pixels."),
  height: amount("Height of an image or video in pixels."),
  duration: amount("Length of a video or audio file in seconds."),
  created: period("When the file or folder was created."),
  modified: period("When the file or folder last changed."),
  color: Schema.optionalKey(
    Color.annotate({
      description:
        "A color in an image or video: a common name, like red or navy, or a hex code, like #1a2a5a.",
    }),
  ),
  traits: Schema.optionalKey(
    Schema.NonEmptyArray(Trait).annotate({
      description: "What an image or video must be. Monochrome means black and white.",
    }),
  ),
});
export type AgentFilters = typeof AgentFilters.Type;

type Amount = NonNullable<AgentFilters["size"]>;
type Period = NonNullable<AgentFilters["modified"]>;

const amountOf = (field: RangeField, { min, max }: Amount = {}): ReadonlyArray<Condition> =>
  min === undefined && max === undefined
    ? []
    : [{ _tag: "Range", field, min: min ?? null, max: max ?? null }];

const since = (field: RangeField, min: number): Condition => ({ _tag: "Range", field, min, max: null });

const periodOf = (field: RangeField, period: Period = {}, now: number): ReadonlyArray<Condition> => [
  ...(period.days === undefined ? [] : [since(field, now - Duration.toMillis(Duration.days(period.days)))]),
  ...(period.since === undefined ? [] : [since(field, startOf(period.since).getTime())]),
  ...(period.before === undefined
    ? []
    : [{ _tag: "Not" as const, condition: since(field, startOf(period.before).getTime()) }]),
];

const colorOf = (color: string): ReadonlyArray<Condition> => {
  const named = colorNamed(color);
  return named ? [{ _tag: "Color", color: named.query }] : [];
};

export const conditionOf = (filters: AgentFilters, now: number): Condition | null => {
  const conditions: ReadonlyArray<Condition> = [
    ...(filters.kinds ? [{ _tag: "Kind" as const, kinds: filters.kinds }] : []),
    ...amountOf("size", filters.size),
    ...amountOf("width", filters.width),
    ...amountOf("height", filters.height),
    ...amountOf("duration", filters.duration),
    ...periodOf("createdAt", filters.created, now),
    ...periodOf("modifiedAt", filters.modified, now),
    ...(filters.color === undefined ? [] : colorOf(filters.color)),
    ...(filters.traits ?? []).map((trait) => ({ _tag: "Trait" as const, trait })),
  ];
  return Arr.isReadonlyArrayNonEmpty(conditions) ? { _tag: "And", conditions } : null;
};
