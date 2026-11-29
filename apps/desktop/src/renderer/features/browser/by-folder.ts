import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import type { FolderOf } from "#renderer/features/files/contents.ts";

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
