import { PropertyKey } from "@starlight/client";
import { facetOf } from "./facets.tsx";
import { type FacetKey, FILE_FACET_KEYS, type Filter, type Item, type Rule } from "./filter.ts";

const FACET_KEYS: ReadonlyArray<FacetKey> = [...FILE_FACET_KEYS, ...PropertyKey.literals];

const parseJoin = (join: unknown) => (join === "or" ? "or" : "and");

const parseRule = (raw: unknown): ReadonlyArray<Rule> => {
  if (typeof raw !== "object" || raw === null) return [];
  const { facet: name, values, negated, join } = raw as Record<string, unknown>;
  const key = FACET_KEYS.find((candidate) => candidate === name);
  if (!key || !Array.isArray(values)) return [];
  const { multiple, conditionOf } = facetOf(key);
  const accepted = [...new Set<unknown>(values)].filter(
    (value) => typeof value === "string" && conditionOf(value, 0) !== null,
  ) as ReadonlyArray<string>;
  return accepted.length === 0
    ? []
    : [
        {
          facet: key,
          values: multiple ? accepted : accepted.slice(0, 1),
          negated: negated === true,
          join: parseJoin(join),
        },
      ];
};

const parseItem = (raw: unknown): ReadonlyArray<Item> => {
  if (typeof raw !== "object" || raw === null || !("rules" in raw)) return parseRule(raw);
  const { rules, join } = raw as Record<string, unknown>;
  return Array.isArray(rules) ? [{ rules: rules.flatMap(parseRule), join: parseJoin(join) }] : [];
};

export const parseFilter = (raw: unknown): Filter => (Array.isArray(raw) ? raw.flatMap(parseItem) : []);
