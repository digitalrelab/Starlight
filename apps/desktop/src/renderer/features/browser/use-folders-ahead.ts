import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import { useEffect } from "react";
import { createWorkQueue, Priority } from "#renderer/lib/work-queue.ts";

const CONCURRENCY = 1;

const queue = createWorkQueue(CONCURRENCY);

export const useFoldersAhead = (
  scope: string,
  folders: ReadonlyArray<Entry>,
  preload: (folder: EntryRef) => Promise<unknown>,
) =>
  useEffect(
    () =>
      queue.requestAll(
        folders.map(({ ref }) => ({
          key: `${scope}:${entryKey(ref)}`,
          task: () => preload(ref).then(() => true),
        })),
        Priority.background,
      ),
    [scope, folders, preload],
  );
