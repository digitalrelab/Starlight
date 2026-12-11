import {
  colorNamed,
  type Condition,
  type EntryMatch,
  FILES,
  FOLDERS,
  insideFolders,
  type Project,
} from "@starlight/client";
import { useStore } from "@starlight/store";
import type { CommandGroup, CommandItem } from "@starlight/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";
import { disambiguate } from "#renderer/features/files/disambiguate.ts";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { hiddenFiles } from "#renderer/features/files/hidden-files.ts";
import { usePrefetchEntry } from "#renderer/features/viewer/use-prefetch-entry.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useLinkActions } from "./use-link-actions.ts";

const MIN_QUERY = 2;
const COLOR_LIMIT = 24;
const FOLDER_LIMIT = 8;
const FILE_LIMIT = 24;

const inside = (condition: Condition, project: Project | null) =>
  project ? insideFolders(condition, [project.folder.ref]) : condition;

interface EntryScope {
  readonly preferred: string | null;
  readonly within: Project | null;
}

type SearchStatus = "idle" | "pending" | "answered";

interface EntryGroups {
  readonly groups: ReadonlyArray<CommandGroup>;
  readonly status: SearchStatus;
}

export const useEntryGroups = (text: string, { preferred, within }: EntryScope): EntryGroups => {
  const { queries } = useStarlight();
  const linkActions = useLinkActions();
  const prefetchEntry = usePrefetchEntry();
  const includeHidden = useStore(hiddenFiles) === "show";
  const searching = text.length >= MIN_QUERY;
  const color = colorNamed(text);
  const search = (where: Condition, limit: number) => ({
    ...queries.entrySearch(
      searching ? { text, where: inside(where, within), includeHidden, limit } : null,
      preferred,
    ),
    placeholderData: keepPreviousData,
  });
  const folderSearch = useQuery(search(FOLDERS, FOLDER_LIMIT));
  const fileSearch = useQuery(search(FILES, FILE_LIMIT));
  const colorSearch = useQuery(
    queries.entrySearch(
      color && {
        text: "",
        where: inside({ _tag: "Color", color: color.query }, within),
        includeHidden,
        limit: COLOR_LIMIT,
      },
      preferred,
    ),
  );
  if (!searching) return { groups: [], status: "idle" };
  const searches = color ? [folderSearch, fileSearch, colorSearch] : [folderSearch, fileSearch];
  const status = searches.some(({ isPending }) => isPending) ? "pending" : "answered";
  const colored = colorSearch.data ?? [];
  const folders = folderSearch.data ?? [];
  const files = fileSearch.data ?? [];
  const detailOf = disambiguate([...folders, ...files, ...colored]);
  const itemOf = (match: EntryMatch): CommandItem => {
    const { entry, location } = match;
    const link = entryLink(match);
    const actions = link && linkActions(link);
    return {
      key: JSON.stringify(entry.ref),
      label: entry.name,
      detail: detailOf(match),
      leading: <EntryIcon kind={itemKindOf(entry)} token={match.token} />,
      prepare: () =>
        entry.kind === "file"
          ? prefetchEntry(location.project, location.directory, entry)
          : actions?.prepare(),
      run: () => actions?.run(),
    };
  };
  return {
    status,
    groups: [
      { label: color?.name ?? "", items: colored.map(itemOf) },
      { label: "Folders", items: folders.map(itemOf) },
      { label: "Files", items: files.map(itemOf) },
    ],
  };
};
