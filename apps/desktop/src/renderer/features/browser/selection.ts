import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import { useLayoutEffect } from "react";
import type { SelectionStore } from "#renderer/lib/selection.ts";

export const selectionId = (entry: Entry) => entry.fileId ?? entryKey(entry.ref);

export const selectedEntries = (selection: SelectionStore, entries: ReadonlyArray<Entry>) =>
  entries.filter((entry) => selection.has(selectionId(entry)));

export const useFollow = (
  selection: SelectionStore,
  entries: ReadonlyArray<Entry> | undefined,
  ref: EntryRef | null,
) => {
  const key = ref && entryKey(ref);
  const entry = key ? entries?.find((candidate) => entryKey(candidate.ref) === key) : undefined;
  const id = entry && selectionId(entry);
  useLayoutEffect(() => {
    if (id) selection.follow(id);
  }, [selection, id]);
};
