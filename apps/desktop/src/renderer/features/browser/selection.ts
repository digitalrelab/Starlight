import { type Entry, type EntryRef, entryKey, stableKey } from "@starlight/client";
import { useLayoutEffect, useRef } from "react";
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
  const keys = refs.map(entryKey);
  const wanted = new Set(keys);
  const target = keys.join(ID_SEPARATOR);
  const joined =
    wanted.size === 0
      ? ""
      : (entries ?? [])
          .filter(({ ref }) => wanted.has(entryKey(ref)))
          .map(selectionId)
          .join(ID_SEPARATOR);
  const followed = useRef({ target, ids: new Set<string>() });
  useLayoutEffect(() => {
    if (followed.current.target !== target) followed.current = { target, ids: new Set() };
    const listed = joined ? joined.split(ID_SEPARATOR) : [];
    const { ids } = followed.current;
    if (listed.every((id) => ids.has(id))) return;
    for (const id of listed) ids.add(id);
    selection.followAll(listed);
  }, [selection, target, joined]);
};

export const useFollow = (
  selection: SelectionStore,
  entries: ReadonlyArray<Entry> | undefined,
  ref: EntryRef | null,
) => useFollowAll(selection, entries, ref ? [ref] : []);
