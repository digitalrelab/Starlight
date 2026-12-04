import { linkOptions } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { use } from "react";
import { toDirectorySearch } from "#renderer/features/navigation/directory-search.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { accepts } from "./facets.tsx";
import { type FacetKey, type Filter, isGroup, newRule } from "./filter.ts";
import { FilterSourceContext } from "./source.ts";

const holds = (filter: Filter, facet: FacetKey, value: string) =>
  filter.some(
    (item) => !isGroup(item) && item.facet === facet && !item.negated && item.values.includes(value),
  );

export const useFilterLink = (projectId: string) => {
  const { queries } = useStarlight();
  const root = useQuery(queries.project(projectId)).data?.folder.ref ?? null;
  const source = use(FilterSourceContext);
  const browsed = source?.projectId === projectId ? source : null;
  const directory = browsed ? browsed.directory : root;
  const filter = browsed?.filter ?? [];
  return (facet: FacetKey, value: string | undefined) => {
    if (value === undefined || !accepts(facet, value)) return undefined;
    const next = holds(filter, facet, value) ? filter : [...filter, newRule(facet, value)];
    return linkOptions({
      to: "/p/$projectId",
      params: { projectId },
      search: { ...toDirectorySearch(directory), filter: next },
    });
  };
};

export type FilterLinker = ReturnType<typeof useFilterLink>;

export type FilterLink = NonNullable<ReturnType<FilterLinker>>;
