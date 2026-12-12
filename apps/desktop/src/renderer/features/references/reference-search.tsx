import type { Entry, EntryLocation, LinkBase, ReferenceMatch } from "@starlight/client";
import { useStore } from "@starlight/store";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { TriggerOption } from "#renderer/features/editor/trigger-menu.tsx";
import { disambiguate } from "#renderer/features/files/disambiguate.ts";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { hiddenFiles } from "#renderer/features/files/hidden-files.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { entryUrl } from "./entry-mention.ts";

export interface ReferenceScope {
  readonly projectId: string | null;
  readonly relativeTo: LinkBase | null;
}

export interface EntryChoice extends TriggerOption {
  readonly group: "Folders" | "Files";
  readonly url: string;
}

interface EntryCandidate {
  readonly entry: Pick<Entry, "ref" | "name" | "kind">;
  readonly folders: ReadonlyArray<string>;
  readonly token: string | null;
  readonly relativePath: string | null;
  readonly elsewhere: string | null;
}

const candidatesOf =
  (elsewhere: (projectId: EntryLocation["project"]) => string | null) =>
  (match: ReferenceMatch): ReadonlyArray<EntryCandidate> => {
    switch (match._tag) {
      case "Entry":
        return [{ ...match, elsewhere: elsewhere(match.location.project) }];
      case "ProjectFolder": {
        const { folder, projectName, relativePath } = match;
        const entry = { ...folder, kind: "directory" as const };
        return [{ entry, folders: [projectName], token: null, relativePath, elsewhere: null }];
      }
      case "Chat":
        return [];
    }
  };

export const entryOption = (url: string, entry: Pick<Entry, "kind" | "name">, token: string | null) => ({
  key: url,
  url,
  leading: <EntryIcon kind={itemKindOf(entry)} token={token} />,
  label: entry.name,
});

const entryChoice = (candidate: EntryCandidate, detail: string | undefined): EntryChoice => ({
  ...entryOption(entryUrl(candidate.entry.ref, candidate.relativePath), candidate.entry, candidate.token),
  group: candidate.entry.kind === "directory" ? "Folders" : "Files",
  detail,
});

export const entryChoices = (candidates: ReadonlyArray<EntryCandidate>) => {
  const trailOf = disambiguate(candidates);
  const named = Map.groupBy(candidates, ({ entry }) => entry.name);
  const collides = ({ entry }: EntryCandidate) => (named.get(entry.name)?.length ?? 0) > 1;
  const detailOf = (candidate: EntryCandidate) => {
    const trail = collides(candidate) ? trailOf(candidate) : undefined;
    const { elsewhere } = candidate;
    if (!elsewhere || trail === undefined || trail === elsewhere) return elsewhere ?? trail;
    return `${elsewhere} / ${trail}`;
  };
  return candidates.map((candidate) => entryChoice(candidate, detailOf(candidate)));
};

export const useReferenceSearch = (query: string, { projectId, relativeTo }: ReferenceScope) => {
  const { queries } = useStarlight();
  const includeHidden = useStore(hiddenFiles) === "show";
  const search = useQuery({
    ...queries.referenceSearch(query, projectId, includeHidden, relativeTo),
    placeholderData: keepPreviousData,
  });
  const projectNames = new Map(useQuery(queries.projects()).data?.map(({ id, name }) => [id, name]));
  const elsewhere = (id: EntryLocation["project"]) =>
    id === projectId ? null : (projectNames.get(id) ?? null);
  const matches = search.data ?? [];
  return {
    matches,
    candidates: matches.flatMap(candidatesOf(elsewhere)),
    settled: !search.isPending && !search.isPlaceholderData,
  };
};
