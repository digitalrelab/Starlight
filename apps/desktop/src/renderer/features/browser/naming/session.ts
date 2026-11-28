import { type CreatableKind, type Entry, type EntryRef, entryKey } from "@starlight/client";
import { useEffect } from "react";
import type { NameDraft } from "#renderer/features/files/name-field.tsx";
import { defineStore, useStore } from "#renderer/lib/store.ts";

export type Naming = { readonly key: number; readonly directory: string } & NameDraft;

const store = defineStore<Naming | null>(null);

let started = 0;

export const startCreating = (
  directory: EntryRef,
  kind: CreatableKind,
  name: string,
  problem: string | null = null,
) => store.set({ key: ++started, directory: entryKey(directory), target: null, kind, name, problem });

export const startRenaming = (directory: EntryRef, entry: Entry) =>
  store.set({
    key: ++started,
    directory: entryKey(directory),
    target: entry.ref,
    kind: entry.kind,
    name: entry.name,
    problem: null,
  });

export const endNaming = (naming: Naming) => {
  if (store.get() === naming) store.set(null);
};

export const useNaming = (directory: EntryRef | null) => {
  const key = directory && entryKey(directory);
  useEffect(
    () => () => {
      if (key !== null && store.get()?.directory === key) store.set(null);
    },
    [key],
  );
  const naming = useStore(store);
  return key !== null && naming?.directory === key ? naming : null;
};
