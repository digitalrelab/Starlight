import type { Condition } from "@starlight/client";
import { facetOf } from "./facets.tsx";
import { type Filter, isGroup, type Item, type Rule } from "./filter.ts";

const combine = (_tag: "And" | "Or", conditions: ReadonlyArray<Condition>): Condition | null => {
  const [first, ...rest] = conditions;
  if (!first) return null;
  return rest.length === 0 ? first : { _tag, conditions: [first, ...rest] };
};

const chain = <Held extends Item>(
  items: ReadonlyArray<Held>,
  conditionOfItem: (item: Held) => Condition | null,
) => {
  const clauses: Array<Array<Condition>> = [];
  for (const item of items) {
    const condition = conditionOfItem(item);
    const clause = clauses.at(-1);
    if (!condition) continue;
    if (clause && item.join === "and") clause.push(condition);
    else clauses.push([condition]);
  }
  return combine(
    "Or",
    clauses.flatMap((clause) => combine("And", clause) ?? []),
  );
};

export const conditionOf = (filter: Filter, today: number): Condition | null => {
  const ofRule = ({ facet, values, negated }: Rule): Condition | null => {
    const { conditionOf } = facetOf(facet);
    const condition = combine(
      "Or",
      values.flatMap((value) => conditionOf(value, today) ?? []),
    );
    return condition && negated ? { _tag: "Not", condition } : condition;
  };
  return chain(filter, (item) => (isGroup(item) ? chain(item.rules, ofRule) : ofRule(item)));
};
