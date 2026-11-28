import { type EntryRef, entryKey, type Listing } from "@starlight/client";
import { hiddenFiles } from "#renderer/features/files/hidden-files.ts";
import { useStore } from "#renderer/lib/store.ts";
import { type Sorting, sortEntries, sortingPreference } from "./sorting.ts";

const listedEntries = (
  { entries }: Listing,
  showHidden: boolean,
  sorting: Sorting,
  opened: EntryRef | null = null,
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
  return (listing: Listing, opened?: EntryRef) => listedEntries(listing, showHidden, sorting, opened);
};

export const currentlyListed = (projectId: string, listing: Listing) =>
  listedEntries(listing, hiddenFiles.get() === "show", sortingPreference(projectId).get());
