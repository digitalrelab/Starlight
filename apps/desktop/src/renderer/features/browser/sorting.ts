import { ArrowDown02Icon, ArrowUp02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Entry } from "@starlight/client";
import { defineStoredFamily, json } from "#renderer/lib/storage.ts";
import { useStore } from "#renderer/lib/store.ts";

export type SortDirection = "asc" | "desc";

interface SortFieldDefinition {
  readonly label: string;
  readonly first: SortDirection;
  readonly directions: Readonly<Record<SortDirection, string>>;
  readonly compare: (a: Entry, b: Entry) => number;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

const byName = (a: Entry, b: Entry) => collator.compare(a.name, b.name);

const definitions = {
  name: {
    label: "Name",
    first: "asc",
    directions: { asc: "A to Z", desc: "Z to A" },
    compare: byName,
  },
  size: {
    label: "Size",
    first: "desc",
    directions: { desc: "Largest first", asc: "Smallest first" },
    compare: (a, b) => (a.kind === "directory" ? 0 : a.size - b.size),
  },
  modified: {
    label: "Modified",
    first: "desc",
    directions: { desc: "Newest first", asc: "Oldest first" },
    compare: (a, b) => a.modifiedAt - b.modifiedAt,
  },
} satisfies Record<string, SortFieldDefinition>;

export type SortField = keyof typeof definitions;

export const sortFields: Readonly<Record<SortField, SortFieldDefinition>> = definitions;

export const sortFieldIds = Object.keys(sortFields) as ReadonlyArray<SortField>;

export const DIRECTION_ICONS = { asc: ArrowUp02Icon, desc: ArrowDown02Icon } as const;

export const OPPOSITE = { asc: "desc", desc: "asc" } as const satisfies Record<SortDirection, SortDirection>;

export interface Sorting {
  readonly field: SortField;
  readonly direction: SortDirection;
}

export const sortedBy = (field: SortField): Sorting => ({ field, direction: sortFields[field].first });

export const clicked = (sorting: Sorting, field: SortField): Sorting =>
  sorting.field === field ? { field, direction: OPPOSITE[sorting.direction] } : sortedBy(field);

const DEFAULT_SORTING = sortedBy("name");

const isField = (value: unknown): value is SortField => sortFieldIds.some((field) => field === value);

const toSorting = (value: unknown): Sorting => {
  if (typeof value !== "object" || value === null) return DEFAULT_SORTING;
  const { field, direction } = value as Record<string, unknown>;
  return isField(field) && (direction === "asc" || direction === "desc")
    ? { field, direction }
    : DEFAULT_SORTING;
};

export const sortingPreference = defineStoredFamily(
  (projectId) => `sorting.${projectId}`,
  json(toSorting),
  DEFAULT_SORTING,
);

export const useSorting = (projectId: string) => {
  const preference = sortingPreference(projectId);
  return [useStore(preference), preference.set] as const;
};

const rank = (entry: Entry) => (entry.kind === "directory" ? 0 : 1);

export const sortEntries = (entries: ReadonlyArray<Entry>, { field, direction }: Sorting) => {
  const sign = direction === "asc" ? 1 : -1;
  const { compare } = sortFields[field];
  return entries.toSorted((a, b) => rank(a) - rank(b) || sign * compare(a, b) || byName(a, b));
};
