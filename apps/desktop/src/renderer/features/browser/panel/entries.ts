import type { Entry, EntryRef } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { currentlyListed, useListedEntries } from "#renderer/features/browser/listed-entries.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const useColumnEntries = (projectId: string, directory: EntryRef | null, enabled = true) => {
  const { queries } = useStarlight();
  const listed = useListedEntries(projectId);
  const { data, isError } = useQuery({ ...queries.entries(projectId, directory), enabled });
  return { entries: data && listed(data.entries), isError };
};

export const useCachedEntries = (projectId: string) => {
  const { queries, queryClient } = useStarlight();
  return (directory: EntryRef | null): ReadonlyArray<Entry> | undefined => {
    const listing = queryClient.getQueryData(queries.entries(projectId, directory).queryKey);
    return listing && currentlyListed(projectId, listing.entries);
  };
};
