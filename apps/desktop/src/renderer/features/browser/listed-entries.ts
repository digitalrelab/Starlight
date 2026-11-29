import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import { useStore } from "@starlight/store";
import { useSuspenseQuery } from "@tanstack/react-query";
import { hiddenFiles } from "#renderer/features/files/hidden-files.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { type Sorting, sortEntries, sortingPreference } from "./sorting.ts";

const listedEntries = (
  entries: ReadonlyArray<Entry>,
  showHidden: boolean,
  sorting: Sorting,
  opened?: EntryRef,
) => {
  const openedKey = opened && entryKey(opened);
  return sortEntries(
    showHidden ? entries : entries.filter(({ ref, hidden }) => !hidden || entryKey(ref) === openedKey),
    sorting,
  );
};

export const useListedEntries = (projectId: string) => {
  const showHidden = useStore(hiddenFiles) === "show";
  const sorting = useStore(sortingPreference(projectId));
  return (entries: ReadonlyArray<Entry>, opened?: EntryRef) =>
    listedEntries(entries, showHidden, sorting, opened);
};

export const useSuspenseListedEntries = (projectId: string, directory: EntryRef | null) => {
  const { queries } = useStarlight();
  const listed = useListedEntries(projectId);
  const { data } = useSuspenseQuery(queries.entries(projectId, directory));
  return listed(data.entries);
};

export const currentlyListed = (projectId: string, entries: ReadonlyArray<Entry>) =>
  listedEntries(entries, hiddenFiles.get() === "show", sortingPreference(projectId).get());
