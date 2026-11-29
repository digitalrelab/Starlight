import { type Condition, entryKey, entryRefOf, type SearchQuery, type ValueQuery } from "@starlight/client";
import { useSteady } from "@starlight/ui";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { disambiguate } from "#renderer/features/files/disambiguate.ts";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { type Choice, facetOf, type Lookup } from "./facets.tsx";
import type { FacetKey } from "./filter.ts";
import { useFilterSource } from "./source.ts";

const FOLDER_LIMIT = 20;

export const matchesText = (text: string, term: string) => text.toLowerCase().includes(term.toLowerCase());

const useFolderChoices = (enabled: boolean, text: string): ReadonlyArray<Choice> | undefined => {
  const { queries } = useStarlight();
  const { projectId, directory, scope } = useFilterSource();
  const project = useQuery(queries.project(projectId)).data;
  const [first, ...rest] = directory ? [directory] : (project?.mounts ?? []).map(({ root }) => root);
  const where: Condition | null = first
    ? {
        _tag: "And",
        conditions: [
          { _tag: "Kind", kinds: ["folder"] },
          { _tag: "Folder", folders: [first, ...rest] },
        ],
      }
    : null;
  const query: SearchQuery = { text, where, includeHidden: scope.includeHidden, limit: FOLDER_LIMIT };
  const { data } = useQuery({
    ...queries.entrySearch(enabled && where ? query : null, projectId),
    placeholderData: keepPreviousData,
  });
  const found = useSteady(data);
  const placeOf = disambiguate(found ?? []);
  return found?.map((match) => ({
    value: entryKey(match.entry.ref),
    label: match.entry.name,
    detail: placeOf(match),
    icon: <KindIcon kind="folder" />,
  }));
};

const useValueChoices = (
  lookup: Extract<Lookup, { readonly _tag: "Values" }> | null,
  labelOf: (value: string) => string,
  text: string,
): ReadonlyArray<Choice> | undefined => {
  const { queries } = useStarlight();
  const { projectId, directory, scope } = useFilterSource();
  const query: ValueQuery | null = lookup && { ...scope, key: lookup.key, text };
  const { data } = useQuery({
    ...queries.propertyValues(projectId, directory, query),
    placeholderData: keepPreviousData,
  });
  const found = useSteady(data);
  return lookup
    ? found?.map((held) => {
        const value = lookup.encode(held);
        return { value, label: labelOf(value) };
      })
    : undefined;
};

const useAvailable = (key: FacetKey, term: string) => {
  const { lookup, labelOf, choices } = facetOf(key);
  const folders = useFolderChoices(lookup?._tag === "Folders", term);
  const values = useValueChoices(lookup?._tag === "Values" ? lookup : null, labelOf, term);
  if (lookup?._tag === "Folders") return folders;
  if (lookup?._tag === "Values") return values;
  return choices.filter(({ label }) => matchesText(label, term));
};

export const useLabelOf = (key: FacetKey, values: ReadonlyArray<string>) => {
  const { queries } = useStarlight();
  const { lookup, labelOf } = facetOf(key);
  const folders =
    lookup?._tag === "Folders"
      ? values.flatMap((value) => {
          const ref = entryRefOf(value);
          return ref ? [{ value, ref }] : [];
        })
      : [];
  const located = useQueries({ queries: folders.map(({ ref }) => queries.locatedEntry(ref)) });
  const names = new Map(folders.map(({ value }, index) => [value, located[index]?.data?.entry.name]));
  return (value: string) => names.get(value) ?? labelOf(value);
};

export const useChoices = (key: FacetKey, selected: ReadonlyArray<string>, term: string) => {
  const available = useAvailable(key, term);
  const labelOf = useLabelOf(key, selected);
  const toChoice = (value: string): Choice => ({ value, label: labelOf(value) });
  const listed = new Map((available ?? []).map((choice) => [choice.value, choice]));
  const missing = [
    ...(facetOf(key).suggest?.(term) ?? []),
    ...selected.filter((value) => matchesText(labelOf(value), term)),
  ].filter((value) => !listed.has(value));
  return {
    choices: [...[...new Set(missing)].map(toChoice), ...listed.values()],
    isPending: available === undefined,
  };
};
