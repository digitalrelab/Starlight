import type { Listing } from "@starlight/client";
import { hiddenFiles } from "#renderer/features/files/hidden-files.ts";
import { useStore } from "#renderer/lib/store.ts";
import { type Sorting, sortEntries, sortingPreference } from "./sorting.ts";

const listedEntries = ({ entries }: Listing, showHidden: boolean, sorting: Sorting) =>
  sortEntries(showHidden ? entries : entries.filter((entry) => !entry.hidden), sorting);

export const useListedEntries = (projectId: string) => {
  const showHidden = useStore(hiddenFiles) === "show";
  const sorting = useStore(sortingPreference(projectId));
  return (listing: Listing) => listedEntries(listing, showHidden, sorting);
};

export const currentlyListed = (projectId: string, listing: Listing) =>
  listedEntries(listing, hiddenFiles.get() === "show", sortingPreference(projectId).get());
