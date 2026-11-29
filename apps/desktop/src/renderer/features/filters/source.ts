import type { EntryRef, FilterScope } from "@starlight/client";
import { useSteady } from "@starlight/ui";
import { createContext, use } from "react";
import type { Filter } from "./filter.ts";

export interface FilterSource {
  readonly projectId: string;
  readonly directory: EntryRef | null;
  readonly filter: Filter;
  readonly scope: FilterScope;
  readonly commit: (filter: Filter) => void;
}

export type Edit<Value> = (next: Value) => Filter;

export const FilterSourceContext = createContext<FilterSource | null>(null);

export const useFilterSource = () => {
  const source = useSteady(use(FilterSourceContext));
  if (!source) throw new Error("Filter controls need a FilterSourceContext.");
  return source;
};
