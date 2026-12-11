import { type Entry, type EntryRef, entryKey, stableKey } from "@starlight/client";
import { useLayoutEffect } from "react";
import type { SelectionStore } from "#renderer/lib/selection.ts";

export const selectionId = stableKey;

export const selectedEntries = (selection: SelectionStore, entries: ReadonlyArray<Entry>) =>
  entries.filter((entry) => selection.has(selectionId(entry)));

const ID_SEPARATOR = "\0";

export const useFollowAll = (
  selection: SelectionStore,
  entries: ReadonlyArray<Entry> | undefined,
  refs: ReadonlyArray<EntryRef>,
) => {
  const keys = new Set(refs.map(entryKey));
  const ids = (entries ?? []).filter(({ ref }) => keys.has(entryKey(ref))).map(selectionId);
  const joined = ids.join(ID_SEPARATOR);
  useLayoutEffect(() => {
    if (joined) selection.followAll(joined.split(ID_SEPARATOR));
  }, [selection, joined]);
};

export const useFollow = (
  selection: SelectionStore,
  entries: ReadonlyArray<Entry> | undefined,
  ref: EntryRef | null,
) => useFollowAll(selection, entries, ref ? [ref] : []);
