import { type Crumb, type Entry, type EntryRef, entryKey } from "@starlight/client";
import { useEffect } from "react";
import { type MediaByFile, useDirectoryMedia } from "./directory-media.ts";
import { useStarlight } from "#renderer/lib/context.ts";

const LOAD_AHEAD = 60;

export type FolderOf = (entry: Entry) => Crumb | null;

export interface Contents {
  readonly entries: ReadonlyArray<Entry>;
  readonly media: MediaByFile | undefined;
  readonly folderOf: FolderOf;
  readonly locationOf: ((entry: Entry) => string) | null;
  readonly hasMore: boolean;
  readonly loadMore: (() => void) | null;
}

interface FolderBatch {
  readonly directory: EntryRef;
  readonly entries: ReadonlyArray<Entry>;
}

export const byFolder = (entries: ReadonlyArray<Entry>, folderOf: FolderOf): ReadonlyArray<FolderBatch> => {
  const batches = new Map<string, { directory: EntryRef; entries: Array<Entry> }>();
  for (const entry of entries) {
    const folder = folderOf(entry);
    if (!folder) continue;
    const key = entryKey(folder.ref);
    const batch = batches.get(key);
    if (batch) batch.entries.push(entry);
    else batches.set(key, { directory: folder.ref, entries: [entry] });
  }
  return [...batches.values()];
};

export const useLoadMore = (lastShown: number, { entries, loadMore }: Contents) => {
  const isNearEnd = lastShown >= entries.length - LOAD_AHEAD;
  useEffect(() => {
    if (isNearEnd) loadMore?.();
  }, [isNearEnd, loadMore]);
};

interface FolderContentsOptions {
  readonly projectId: string;
  readonly folder: Crumb | null;
  readonly entries: ReadonlyArray<Entry>;
  readonly processesMedia: boolean;
}

export const useFolderContents = ({
  projectId,
  folder,
  entries,
  processesMedia,
}: FolderContentsOptions): Contents => {
  const { subscriptions } = useStarlight();
  const directory = folder?.ref ?? null;
  const media = useDirectoryMedia(projectId, directory);
  useEffect(
    () => (directory && processesMedia ? subscriptions.media(projectId, directory) : undefined),
    [subscriptions, projectId, directory, processesMedia],
  );
  return { entries, media, folderOf: () => folder, locationOf: null, hasMore: false, loadMore: null };
};
