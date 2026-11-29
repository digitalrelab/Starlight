import type { Entry, FilterSort } from "@starlight/client";
import { defineStoredFamily, json } from "#renderer/lib/storage.ts";

export type SortDirection = "asc" | "desc";

interface SortFieldDefinition {
  readonly label: string;
  readonly first: SortDirection;
  readonly directions: Readonly<Record<SortDirection, string>>;
  readonly filterBy: FilterSort["by"];
  readonly compare: (a: Entry, b: Entry) => number;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

const byName = (a: Entry, b: Entry) => collator.compare(a.name, b.name);

export const sortFields = {
  name: {
    label: "Name",
    first: "asc",
    directions: { asc: "A to Z", desc: "Z to A" },
    filterBy: "name",
    compare: byName,
  },
  size: {
    label: "Size",
    first: "desc",
    directions: { desc: "Largest first", asc: "Smallest first" },
    filterBy: "size",
    compare: (a, b) => (a.kind === "directory" ? 0 : a.size - b.size),
  },
  modified: {
    label: "Modified",
    first: "desc",
    directions: { desc: "Newest first", asc: "Oldest first" },
    filterBy: "modifiedAt",
    compare: (a, b) => a.modifiedAt - b.modifiedAt,
  },
} satisfies Record<string, SortFieldDefinition>;

export type SortField = keyof typeof sortFields;

export const sortFieldIds = Object.keys(sortFields) as ReadonlyArray<SortField>;

export const OPPOSITE = { asc: "desc", desc: "asc" } as const satisfies Record<SortDirection, SortDirection>;

export interface Sorting {
  readonly field: SortField;
  readonly direction: SortDirection;
}

export const sortedBy = (field: SortField): Sorting => ({ field, direction: sortFields[field].first });

const DEFAULT_SORTING = sortedBy("name");

const isField = (value: unknown): value is SortField => sortFieldIds.some((field) => field === value);

export const parseSorting = (value: unknown): Sorting | null => {
  if (typeof value !== "object" || value === null) return null;
  const { field, direction } = value as Record<string, unknown>;
  return isField(field) && (direction === "asc" || direction === "desc") ? { field, direction } : null;
};

export const sortingPreference = defineStoredFamily(
  (projectId) => `sorting.${projectId}`,
  json((value) => parseSorting(value) ?? DEFAULT_SORTING),
  DEFAULT_SORTING,
);

export interface SortControl {
  readonly sorting: Sorting | null;
  readonly ranks: boolean;
  readonly sortBy: (sorting: Sorting | null) => void;
}

export const toFilterSort = ({ field, direction }: Sorting): FilterSort => ({
  by: sortFields[field].filterBy,
  direction,
});

const rank = (entry: Entry) => (entry.kind === "directory" ? 0 : 1);

export const sortEntries = (entries: ReadonlyArray<Entry>, { field, direction }: Sorting) => {
  const sign = direction === "asc" ? 1 : -1;
  const { compare } = sortFields[field];
  return entries.toSorted((a, b) => rank(a) - rank(b) || sign * compare(a, b) || byName(a, b));
};
