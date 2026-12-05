import { linkOptions, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { type MouseEvent, use } from "react";
import { toDirectorySearch } from "#renderer/features/navigation/directory-search.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { accepts } from "./facets.tsx";
import { type FacetKey, type Filter, isGroup, newRule, type Rule } from "./filter.ts";
import { FilterSourceContext } from "./source.ts";

const holds = (filter: Filter, { facet, values, negated }: Rule) =>
  filter.some(
    (item) =>
      !isGroup(item) &&
      item.facet === facet &&
      item.negated === negated &&
      values.every((value) => item.values.includes(value)),
  );

const adding = (filter: Filter, rule: Rule) => (holds(filter, rule) ? filter : [...filter, rule]);

export const useFilterLink = (projectId: string) => {
  const { queries } = useStarlight();
  const navigate = useNavigate();
  const root = useQuery(queries.project(projectId)).data?.folder.ref ?? null;
  const source = use(FilterSourceContext);
  const browsed = source?.projectId === projectId ? source : null;
  const directory = browsed ? browsed.directory : root;
  const filter = browsed?.filter ?? [];
  const linkWith = (rule: Rule) =>
    linkOptions({
      to: "/p/$projectId",
      params: { projectId },
      search: { ...toDirectorySearch(directory), filter: adding(filter, rule) },
    });
  return (facet: FacetKey, value: string | undefined) => {
    if (value === undefined || !accepts(facet, value)) return undefined;
    const rule = newRule(facet, value);
    return {
      ...linkWith(rule),
      onClick: (event: MouseEvent) => {
        if (!event.altKey) return;
        event.preventDefault();
        void navigate(linkWith({ ...rule, negated: true }));
      },
    };
  };
};

export type FilterLinker = ReturnType<typeof useFilterLink>;

export type FilterLink = NonNullable<ReturnType<FilterLinker>>;
