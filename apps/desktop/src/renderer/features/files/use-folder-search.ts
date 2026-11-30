import type { EntryRef, SearchQuery } from "@starlight/client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

const LIMIT = 20;

interface FolderSearch extends Pick<SearchQuery, "text" | "includeHidden"> {
  readonly projectId: string;
  readonly within: ReadonlyArray<EntryRef>;
  readonly enabled: boolean;
}

export const useFolderSearch = ({ projectId, within, enabled, ...search }: FolderSearch) => {
  const { queries } = useStarlight();
  const [first, ...rest] = within;
  const query: SearchQuery | null =
    enabled && first
      ? {
          ...search,
          where: {
            _tag: "And",
            conditions: [
              { _tag: "Kind", kinds: ["folder"] },
              { _tag: "Folder", folders: [first, ...rest] },
            ],
          },
          limit: LIMIT,
        }
      : null;
  return useQuery({ ...queries.entrySearch(query, projectId), placeholderData: keepPreviousData });
};
