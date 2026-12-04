import { colorNamed, type EntryMatch } from "@starlight/client";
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

export const useEntryGroups = (text: string, projectId: string | null): ReadonlyArray<CommandGroup> => {
  const { queries } = useStarlight();
  const linkActions = useLinkActions();
  const prefetchEntry = usePrefetchEntry();
  const includeHidden = useStore(hiddenFiles) === "show";
  const searching = text.length >= MIN_QUERY;
  const color = colorNamed(text);
  const { data = [] } = useQuery({
    ...queries.referenceSearch(text, projectId, includeHidden),
    enabled: searching,
    placeholderData: keepPreviousData,
    select: (matches) => matches.filter((match) => match._tag === "Entry"),
  });
  const { data: colored = [] } = useQuery(
    queries.entrySearch(
      color && {
        text: "",
        where: { _tag: "Color", color: color.query },
        includeHidden,
        limit: COLOR_LIMIT,
      },
      projectId,
    ),
  );
  if (!searching) return [];
  const detailOf = disambiguate([...data, ...colored]);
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
  const folders = data.filter(({ entry }) => entry.kind === "directory");
  const files = data.filter(({ entry }) => entry.kind !== "directory");
  return [
    { label: color?.name ?? "", items: colored.map(itemOf) },
    { label: "Folders", items: folders.map(itemOf) },
    { label: "Files", items: files.map(itemOf) },
  ];
};
