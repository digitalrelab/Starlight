import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import type { TrailOf } from "#renderer/features/files/contents.ts";

interface FolderBatch {
  readonly directory: EntryRef;
  readonly entries: ReadonlyArray<Entry>;
}

export const byFolder = (entries: ReadonlyArray<Entry>, trailOf: TrailOf): ReadonlyArray<FolderBatch> => {
  const chosen = new Set(entries.map(({ ref }) => entryKey(ref)));
  const batches = new Map<string, { directory: EntryRef; entries: Array<Entry> }>();
  for (const entry of entries) {
    const trail = trailOf(entry);
    const folder = trail.at(-1);
    if (!folder || trail.some(({ ref }) => chosen.has(entryKey(ref)))) continue;
    const key = entryKey(folder.ref);
    const batch = batches.get(key);
    if (batch) batch.entries.push(entry);
    else batches.set(key, { directory: folder.ref, entries: [entry] });
  }
  return [...batches.values()];
};
