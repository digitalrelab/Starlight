import type { ItemKind, PropertyKey } from "@starlight/client";

export const FILE_FACET_KEYS = ["kind", "folder", "created", "modified", "size", "color"] as const;

export type FileFacetKey = (typeof FILE_FACET_KEYS)[number];

export type FacetKey = FileFacetKey | PropertyKey;

export type Join = "and" | "or";

export interface Rule {
  readonly facet: FacetKey;
  readonly values: ReadonlyArray<string>;
  readonly negated: boolean;
  readonly join: Join;
}

export interface Group {
  readonly rules: ReadonlyArray<Rule>;
  readonly join: Join;
}

export type Item = Rule | Group;

export type Filter = ReadonlyArray<Item>;

export const NEW_GROUP: Group = { rules: [], join: "and" };

export const newRule = (facet: FacetKey, value: string): Rule => ({
  facet,
  values: [value],
  negated: false,
  join: "and",
});

export const isGroup = (item: Item): item is Group => "rules" in item;

export const otherJoin = (join: Join): Join => (join === "and" ? "or" : "and");

export const replaceAt = <Held extends Item>(
  items: ReadonlyArray<Held>,
  index: number,
  next: Held | null,
): ReadonlyArray<Held> =>
  next === null || (!isGroup(next) && next.values.length === 0)
    ? items.toSpliced(index, 1)
    : items.with(index, next);

export const toggleValue = (values: ReadonlyArray<string>, value: string): ReadonlyArray<string> =>
  values.includes(value) ? values.filter((held) => held !== value) : [...values, value];

const isKindRule = <Held extends Item>(item: Held): item is Held & Rule =>
  !isGroup(item) && item.facet === "kind" && !item.negated;

export const kindsIn = (items: ReadonlyArray<Item>) => items.find(isKindRule)?.values ?? [];

export const toggleKind = <Held extends Item>(
  items: ReadonlyArray<Held>,
  kind: ItemKind,
): ReadonlyArray<Held | Rule> => {
  const index = items.findIndex(isKindRule);
  const rule = items[index];
  return rule && isKindRule(rule)
    ? replaceAt<Held | Rule>(items, index, { ...rule, values: toggleValue(rule.values, kind) })
    : [...items, newRule("kind", kind)];
};
