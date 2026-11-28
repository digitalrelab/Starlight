import {
  type Entry,
  type LinkBase,
  type ReferenceMatch,
  referenceUrl,
  relativeUrlOf,
} from "@starlight/client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { TriggerOption } from "#renderer/features/editor/trigger-menu.tsx";
import { disambiguate } from "#renderer/features/files/disambiguate.ts";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { hiddenFiles } from "#renderer/features/files/hidden-files.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useStore } from "#renderer/lib/store.ts";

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
}

const candidatesOf = (match: ReferenceMatch): ReadonlyArray<EntryCandidate> => {
  switch (match._tag) {
    case "Entry":
      return [match];
    case "Mount": {
      const { mount, projectName, relativePath } = match;
      const entry = { ref: mount.root, name: mount.name, kind: "directory" as const };
      return [{ entry, folders: [projectName], token: null, relativePath }];
    }
    case "Chat":
      return [];
  }
};

export const entryCandidates = (matches: ReadonlyArray<ReferenceMatch>) => matches.flatMap(candidatesOf);

const urlOf = ({ entry: { ref }, relativePath }: EntryCandidate) =>
  relativePath === null ? referenceUrl({ _tag: "Entry", ref }) : relativeUrlOf(relativePath);

export const entryOption = (url: string, entry: Pick<Entry, "kind" | "name">, token: string | null) => ({
  key: url,
  url,
  leading: <EntryIcon kind={itemKindOf(entry)} token={token} />,
  label: entry.name,
});

const entryChoice = (candidate: EntryCandidate, detail: string | undefined): EntryChoice => ({
  ...entryOption(urlOf(candidate), candidate.entry, candidate.token),
  group: candidate.entry.kind === "directory" ? "Folders" : "Files",
  detail,
});

export const entryChoices = (candidates: ReadonlyArray<EntryCandidate>) => {
  const detailOf = disambiguate(candidates);
  const named = Map.groupBy(candidates, ({ entry }) => entry.name);
  const collides = ({ entry }: EntryCandidate) => (named.get(entry.name)?.length ?? 0) > 1;
  return candidates.map((candidate) =>
    entryChoice(candidate, collides(candidate) ? detailOf(candidate) : undefined),
  );
};

export const useReferenceSearch = (query: string, { projectId, relativeTo }: ReferenceScope) => {
  const { queries } = useStarlight();
  const includeHidden = useStore(hiddenFiles) === "show";
  const search = useQuery({
    ...queries.referenceSearch(query, projectId, includeHidden, relativeTo),
    placeholderData: keepPreviousData,
  });
  return { matches: search.data ?? [], settled: !search.isPending && !search.isPlaceholderData };
};
