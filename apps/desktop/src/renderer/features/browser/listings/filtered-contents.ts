import { type Entry, type EntryMatch, type EntryRef, entryKey, type FilterRequest } from "@starlight/client";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import type { Contents } from "#renderer/features/files/contents.ts";
import { byFileId } from "#renderer/features/files/directory-media.ts";
import { useStarlight } from "#renderer/lib/context.ts";

interface FilteredContentsOptions {
  readonly projectId: string;
  readonly directory: EntryRef | null;
  readonly name: string;
  readonly depth: number;
  readonly request: FilterRequest;
}

export const useFilteredContents = ({
  projectId,
  directory,
  name,
  depth,
  request,
}: FilteredContentsOptions): Contents => {
  const { queries } = useStarlight();
  const { data, error, isFetching, hasNextPage, fetchNextPage } = useInfiniteQuery({
    ...queries.filteredEntries(projectId, directory, request),
    placeholderData: keepPreviousData,
  });
  if (error && !data) throw error;
  const pages = data?.pages ?? [];
  const matches = new Map<string, EntryMatch>(
    pages.flatMap((page) => page.matches.map((match) => [entryKey(match.entry.ref), match] as const)),
  );
  const matchOf = ({ ref }: Entry) => matches.get(entryKey(ref));
  return {
    entries: [...matches.values()].map(({ entry }) => entry),
    media: byFileId(pages.flatMap((page) => page.media)),
    trailOf: (entry) => matchOf(entry)?.trail ?? [],
    locationOf: (entry) => matchOf(entry)?.folders.slice(depth).join(" / ") || name,
    hasMore: hasNextPage,
    loadMore:
      hasNextPage && !isFetching && !error ? () => void fetchNextPage({ cancelRefetch: false }) : null,
  };
};
