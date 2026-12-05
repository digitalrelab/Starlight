import { linkOptions, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { type MouseEvent, use } from "react";
import { toDirectorySearch } from "#renderer/features/navigation/directory-search.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { accepts } from "./facets.tsx";
import { type FacetKey, type Filter, isGroup, type Item, newRule, type Rule } from "./filter.ts";
import { FilterSourceContext } from "./source.ts";

const withValue = (filter: Filter, facet: FacetKey, value: string, negated: boolean): Filter => {
  const holds = (item: Item): item is Rule =>
    !isGroup(item) && item.facet === facet && item.values.includes(value);
  if (filter.some((item) => holds(item) && item.negated === negated)) return filter;
  const kept = filter.flatMap((item): ReadonlyArray<Item> => {
    if (!holds(item)) return [item];
    const values = item.values.filter((held) => held !== value);
    return values.length === 0 ? [] : [{ ...item, values }];
  });
  return [...kept, { ...newRule(facet, value), negated }];
};

export const useFilterLink = (projectId: string) => {
  const { queries } = useStarlight();
  const navigate = useNavigate();
  const root = useQuery(queries.project(projectId)).data?.folder.ref ?? null;
  const source = use(FilterSourceContext);
  const browsed = source?.projectId === projectId ? source : null;
  const directory = browsed ? browsed.directory : root;
  const filter = browsed?.filter ?? [];
  const linkWith = (facet: FacetKey, value: string, negated: boolean) =>
    linkOptions({
      to: "/p/$projectId",
      params: { projectId },
      search: { ...toDirectorySearch(directory), filter: withValue(filter, facet, value, negated) },
    });
  return (facet: FacetKey, value: string | undefined) => {
    if (value === undefined || !accepts(facet, value)) return undefined;
    return {
      ...linkWith(facet, value, false),
      onClick: (event: MouseEvent) => {
        if (!event.altKey) return;
        event.preventDefault();
        void navigate(linkWith(facet, value, true));
      },
    };
  };
};

export type FilterLinker = ReturnType<typeof useFilterLink>;

export type FilterLink = NonNullable<ReturnType<FilterLinker>>;
