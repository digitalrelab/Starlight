import type { Crumb, Entry } from "@starlight/client";
import { useEffect } from "react";
import type { MediaByFile } from "./directory-media.ts";

const LOAD_AHEAD = 60;

export type TrailOf = (entry: Entry) => ReadonlyArray<Crumb>;

export interface Contents {
  readonly entries: ReadonlyArray<Entry>;
  readonly media: MediaByFile | undefined;
  readonly trailOf: TrailOf;
  readonly locationOf: ((entry: Entry) => string) | null;
  readonly hasMore: boolean;
  readonly loadMore: (() => void) | null;
}

export const useLoadMore = (lastShown: number, { entries, loadMore }: Contents) => {
  const isNearEnd = lastShown >= entries.length - LOAD_AHEAD;
  useEffect(() => {
    if (isNearEnd) loadMore?.();
  }, [isNearEnd, loadMore]);
};
