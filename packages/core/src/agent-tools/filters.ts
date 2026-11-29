import {
  colorNamed,
  type Condition,
  ItemKind,
  PROPERTIES,
  type PropertyDefinition,
  PropertyKey,
  type RangeField,
} from "@starlight/contracts";
import { Array as Arr, Duration, Record, Schema } from "effect";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const startOf = (date: string) => new Date(`${date}T00:00`);

const isDate = (text: string) => DATE.test(text) && startOf(text).getDate() === Number(text.slice(-2));

const date = (description: string) =>
  Schema.optionalKey(
    Schema.String.annotate({ description }).check(
      Schema.makeFilter((text) => isDate(text) || "Expected a real date, written as YYYY-MM-DD"),
    ),
  );

const Amount = Schema.Struct({
  min: Schema.optionalKey(Schema.Finite),
  max: Schema.optionalKey(Schema.Finite),
});
type Amount = typeof Amount.Type;

const FILTER_BY_TYPE = {
  text: Schema.String,
  number: Amount,
  checkbox: Schema.Literal(true),
};

const propertyFilter = ({ label, type, unit }: PropertyDefinition) =>
  Schema.optionalKey(
    FILTER_BY_TYPE[type].annotate({ description: unit ? `${label} in ${unit}.` : `${label}.` }),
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
  size: Schema.optionalKey(Amount.annotate({ description: "File size in bytes." })),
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
  properties: Schema.optionalKey(
    Schema.Struct(Record.map(PROPERTIES, propertyFilter)).annotate({
      description: "All of these properties.",
    }),
  ),
});
export type AgentFilters = typeof AgentFilters.Type;

type Period = NonNullable<AgentFilters["modified"]>;
type PropertyFilter = NonNullable<AgentFilters["properties"]>[PropertyKey];

const range = (field: RangeField, { min, max }: Amount): Condition => ({
  _tag: "Range",
  field,
  min: min ?? null,
  max: max ?? null,
});

const whereAmount = (field: RangeField, amount: Amount = {}): ReadonlyArray<Condition> =>
  amount.min === undefined && amount.max === undefined ? [] : [range(field, amount)];

const wherePeriod = (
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

const whereProperty = (field: PropertyKey, filter: PropertyFilter): ReadonlyArray<Condition> => {
  if (filter === true) return [{ _tag: "Equals", field, value: true }];
  if (typeof filter === "string") {
    const text = filter.trim();
    return text === "" ? [] : [{ _tag: "Contains", field, text }];
  }
  return whereAmount(field, filter);
};

export const conditionOf = (filters: AgentFilters, now: number): Condition | null => {
  const { kinds = [], properties = {} } = filters;
  const color = filters.color === undefined ? null : colorNamed(filters.color);
  const conditions: ReadonlyArray<Condition> = [
    ...(Arr.isReadonlyArrayNonEmpty(kinds) ? [{ _tag: "Kind" as const, kinds }] : []),
    ...whereAmount("size", filters.size),
    ...wherePeriod("createdAt", filters.created, now),
    ...wherePeriod("modifiedAt", filters.modified, now),
    ...(color ? [{ _tag: "Color" as const, color: color.query }] : []),
    ...PropertyKey.literals.flatMap((key) => whereProperty(key, properties[key])),
  ];
  return Arr.isReadonlyArrayNonEmpty(conditions) ? { _tag: "And", conditions } : null;
};
