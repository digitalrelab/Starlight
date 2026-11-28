import { type CreatableKind, type Entry, type EntryRef, entryKey } from "@starlight/client";
import { useIsMutating } from "@tanstack/react-query";
import { useEffect } from "react";
import { type NameDraft, renameDraft } from "#renderer/features/files/name-field.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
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
  store.set({ key: ++started, directory: entryKey(directory), ...renameDraft(entry) });

export const isNaming = (naming: Naming) => store.get() === naming;

export const endNaming = (naming: Naming) => {
  if (isNaming(naming)) store.set(null);
};

export const useNaming = (directory: EntryRef | null, entries: ReadonlyArray<Entry> | undefined) => {
  const { mutations } = useStarlight();
  const isSaving = useIsMutating({ mutationKey: mutations.nameEntry().mutationKey }) > 0;
  const key = directory && entryKey(directory);
  useEffect(
    () => () => {
      if (key !== null && store.get()?.directory === key) store.set(null);
    },
    [key],
  );
  const latest = useStore(store);
  const naming = key !== null && latest?.directory === key ? latest : null;
  const target = naming?.target ? entryKey(naming.target) : null;
  const isGone = target !== null && entries?.every(({ ref }) => entryKey(ref) !== target);
  useEffect(() => {
    if (naming && isGone && !isSaving) endNaming(naming);
  }, [naming, isGone, isSaving]);
  return naming;
};
