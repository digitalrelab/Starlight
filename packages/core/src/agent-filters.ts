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
      days: Schema.optionalKey(
        Schema.Finite.annotate({ description: "How many days to look back from now." }),
      ),
      since: date("This date or later, written as YYYY-MM-DD."),
      before: date("Earlier than this date, written as YYYY-MM-DD."),
    }).annotate({ description }),
  );

export const AgentFilters = Schema.Struct({
  kinds: Schema.optionalKey(Schema.Array(ItemKind).annotate({ description: "Any of these kinds." })),
  size: amount("File size in bytes."),
  width: amount("Width in pixels."),
  height: amount("Height in pixels."),
  duration: amount("Length of a video or audio file in seconds."),
  created: period("When the file or folder was created."),
  modified: period("When the file or folder last changed."),
  color: Schema.optionalKey(
    Schema.String.annotate({
      description: "A common color name, like red or navy, or a hex code, like #1a2a5a.",
    }).check(
      Schema.makeFilter(
        (color) =>
          colorNamed(color) !== null || "Expected a common color name, like red or navy, or a hex code",
      ),
    ),
  ),
  traits: Schema.optionalKey(
    Schema.Array(Trait).annotate({
      description: "All of these traits. Monochrome means black and white.",
    }),
  ),
});
export type AgentFilters = typeof AgentFilters.Type;

type Amount = NonNullable<AgentFilters["size"]>;
type Period = NonNullable<AgentFilters["modified"]>;

const range = (field: RangeField, { min, max }: Amount): Condition => ({
  _tag: "Range",
  field,
  min: min ?? null,
  max: max ?? null,
});

const amountOf = (field: RangeField, amount: Amount = {}): ReadonlyArray<Condition> =>
  amount.min === undefined && amount.max === undefined ? [] : [range(field, amount)];

const periodOf = (
  field: RangeField,
  { days, since, before }: Period = {},
  now: number,
): ReadonlyArray<Condition> => {
  const from = (min: number) => range(field, { min });
  return [
    ...(days === undefined ? [] : [from(now - Duration.toMillis(Duration.days(days)))]),
    ...(since === undefined ? [] : [from(startOf(since).getTime())]),
    ...(before === undefined ? [] : [{ _tag: "Not" as const, condition: from(startOf(before).getTime()) }]),
  ];
};

export const conditionOf = (filters: AgentFilters, now: number): Condition | null => {
  const { kinds = [], traits = [] } = filters;
  const color = filters.color === undefined ? null : colorNamed(filters.color);
  const conditions: ReadonlyArray<Condition> = [
    ...(Arr.isReadonlyArrayNonEmpty(kinds) ? [{ _tag: "Kind" as const, kinds }] : []),
    ...amountOf("size", filters.size),
    ...amountOf("width", filters.width),
    ...amountOf("height", filters.height),
    ...amountOf("duration", filters.duration),
    ...periodOf("createdAt", filters.created, now),
    ...periodOf("modifiedAt", filters.modified, now),
    ...(color ? [{ _tag: "Color" as const, color: color.query }] : []),
    ...traits.map((trait) => ({ _tag: "Trait" as const, trait })),
  ];
  return Arr.isReadonlyArrayNonEmpty(conditions) ? { _tag: "And", conditions } : null;
};
