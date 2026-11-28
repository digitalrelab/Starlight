import {
  type Entry,
  type EntryReferenceMatch,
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
import { hiddenFiles } from "#renderer/features/settings/files.ts";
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

export const isEntryMatch = (match: ReferenceMatch): match is EntryReferenceMatch => match._tag === "Entry";

const urlOf = ({ ref, relativePath }: EntryReferenceMatch) =>
  relativePath === null ? referenceUrl({ _tag: "Entry", ref }) : relativeUrlOf(relativePath);

export const entryOption = (url: string, entry: Pick<Entry, "kind" | "name">, token: string | null) => ({
  key: url,
  url,
  leading: <EntryIcon kind={itemKindOf(entry)} token={token} />,
  label: entry.name,
});

const entryChoice = (match: EntryReferenceMatch, detail: string | undefined): EntryChoice => ({
  ...entryOption(urlOf(match), match.location, match.location.token),
  group: match.location.kind === "directory" ? "Folders" : "Files",
  detail,
});

export const entryChoices = (matches: ReadonlyArray<EntryReferenceMatch>) => {
  const detailOf = disambiguate(matches);
  const named = Map.groupBy(matches, ({ location }) => location.name);
  const collides = (match: EntryReferenceMatch) => (named.get(match.location.name)?.length ?? 0) > 1;
  return matches.map((match) => entryChoice(match, collides(match) ? detailOf(match) : undefined));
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
