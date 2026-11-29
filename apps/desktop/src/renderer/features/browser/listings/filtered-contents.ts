import {
  type Entry,
  type EntryMatch,
  type EntryRef,
  entryKey,
  type FilterRequest,
  stableKey,
} from "@starlight/client";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";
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

export const useWithOpened = (contents: Contents, opened: EntryRef): Contents | null => {
  const { queries } = useStarlight();
  const { data: located, isError } = useQuery(queries.locatedEntry(opened));
  const { entries, trailOf } = contents;
  const openedKey = entryKey(opened);
  const listedAt = entries.findIndex(({ ref }) => entryKey(ref) === openedKey);
  const [shownAt, setShownAt] = useState(0);
  if (listedAt >= 0 && listedAt !== shownAt) setShownAt(listedAt);
  if (listedAt >= 0 || isError) return contents;
  if (!located) return null;
  const { entry, trail } = located;
  const isListed = entries.some((listed) => stableKey(listed) === stableKey(entry));
  return isListed || trail.length === 0
    ? contents
    : {
        ...contents,
        entries: entries.toSpliced(shownAt, 0, entry),
        trailOf: (shown) => (shown === entry ? trail : trailOf(shown)),
      };
};
