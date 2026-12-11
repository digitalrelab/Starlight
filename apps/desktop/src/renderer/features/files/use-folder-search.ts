import { type EntryRef, FOLDERS, insideFolders, type SearchQuery } from "@starlight/client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

const LIMIT = 20;

interface Options extends Pick<SearchQuery, "text" | "includeHidden"> {
  readonly projectId: string;
  readonly within: ReadonlyArray<EntryRef>;
  readonly enabled: boolean;
}

export const useFolderSearch = ({ projectId, within, enabled, ...search }: Options) => {
  const { queries } = useStarlight();
  const [first, ...rest] = within;
  const query: SearchQuery | null =
    enabled && first
      ? {
          ...search,
          where: insideFolders(FOLDERS, [first, ...rest]),
          limit: LIMIT,
        }
      : null;
  return useQuery({ ...queries.entrySearch(query, projectId), placeholderData: keepPreviousData });
};
