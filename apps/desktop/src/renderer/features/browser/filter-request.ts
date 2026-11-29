import { type FilterRequest, ranksByColor } from "@starlight/client";
import { conditionOf } from "#renderer/features/filters/condition.ts";
import type { Filter } from "#renderer/features/filters/filter.ts";
import { parseFilter } from "#renderer/features/filters/parse.ts";
import { parseSorting, type Sorting, toFilterSort } from "./sorting.ts";

export interface FilterSearch {
  readonly filter?: Filter;
  readonly sort?: Sorting;
}

export const parseFilterSearch = (search: {
  readonly [Key in keyof FilterSearch]?: unknown;
}): FilterSearch => {
  const filter = parseFilter(search.filter);
  const sort = parseSorting(search.sort);
  return filter.length === 0 ? {} : { filter, ...(sort && { sort }) };
};

interface Filtering {
  readonly filter: Filter;
  readonly sort: Sorting | null;
}

interface Preferences {
  readonly sorting: Sorting;
  readonly includeHidden: boolean;
  readonly today: number;
}

export const filterRequest = (
  { filter, sort }: Filtering,
  { sorting, includeHidden, today }: Preferences,
): FilterRequest | null => {
  const where = conditionOf(filter, today);
  if (!where) return null;
  const chosen = ranksByColor(where) ? sort : sorting;
  return { where, includeHidden, sort: chosen && toFilterSort(chosen) };
};
