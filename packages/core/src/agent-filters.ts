import { colorNamed, type Condition, ItemKind, type RangeField, Trait } from "@starlight/contracts";
import { Array as Arr, Duration, Schema } from "effect";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const startOf = (date: string) => new Date(`${date}T00:00`);

const isDate = (text: string) => DATE.test(text) && startOf(text).getDate() === Number(text.slice(-2));

const date = (description: string) =>
  Schema.optionalKey(
    Schema.String.annotate({ description }).check(
      Schema.makeFilter((text) => isDate(text) || "Expected a real date, written as YYYY-MM-DD"),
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
      since: date("This date or later, written as YYYY-MM-DD."),
      before: date("Earlier than this date, written as YYYY-MM-DD."),
    }).annotate({ description }),
  );

export const AgentFilters = Schema.Struct({
  kinds: Schema.optionalKey(Schema.Array(ItemKind).annotate({ description: "Any of these kinds." })),
  size: amount("File size in bytes."),
  width: amount("Width of an image or video in pixels."),
  height: amount("Height of an image or video in pixels."),
  duration: amount("Length of a video or audio file in seconds."),
  created: period("When the file or folder was created."),
  modified: period("When the file or folder last changed."),
  color: Schema.optionalKey(
    Schema.String.annotate({
      description:
        "A color in an image or video: a common name, like red or navy, or a hex code, like #1a2a5a.",
    }).check(
      Schema.makeFilter(
        (color) =>
          colorNamed(color) !== null || "Expected a common color name, like red or navy, or a hex code",
      ),
    ),
  ),
  traits: Schema.optionalKey(
    Schema.Array(Trait).annotate({
      description: "All of these traits. A monochrome image or video is black and white.",
    }),
  ),
});
export type AgentFilters = typeof AgentFilters.Type;

type Amount = NonNullable<AgentFilters["size"]>;
type Period = NonNullable<AgentFilters["modified"]>;

const kindOf = (kinds: ReadonlyArray<ItemKind> = []): ReadonlyArray<Condition> =>
  Arr.isReadonlyArrayNonEmpty(kinds) ? [{ _tag: "Kind", kinds }] : [];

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

const colorOf = (text = ""): ReadonlyArray<Condition> => {
  const color = colorNamed(text);
  return color ? [{ _tag: "Color", color: color.query }] : [];
};

const traitsOf = (traits: ReadonlyArray<Trait> = []): ReadonlyArray<Condition> =>
  traits.map((trait) => ({ _tag: "Trait", trait }));

export const conditionOf = (filters: AgentFilters, now: number): Condition | null => {
  const conditions = [
    ...kindOf(filters.kinds),
    ...amountOf("size", filters.size),
    ...amountOf("width", filters.width),
    ...amountOf("height", filters.height),
    ...amountOf("duration", filters.duration),
    ...periodOf("createdAt", filters.created, now),
    ...periodOf("modifiedAt", filters.modified, now),
    ...colorOf(filters.color),
    ...traitsOf(filters.traits),
  ];
  return Arr.isReadonlyArrayNonEmpty(conditions) ? { _tag: "And", conditions } : null;
};
