import { type CreatableKind, type Entry, type EntryRef, entryKey } from "@starlight/client";
import { createStore, useStore } from "@starlight/store";
import { useIsMutating } from "@tanstack/react-query";
import { useEffect } from "react";
import { type NameDraft, renameDraft } from "#renderer/features/files/name-field.tsx";
import { directoryKey } from "#renderer/features/navigation/directory-search.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export type Naming = {
  readonly key: number;
  readonly place: string;
  readonly directory: EntryRef;
} & NameDraft;

const store = createStore<Naming | null>(null);

let started = 0;

export const startCreating = (
  directory: EntryRef,
  kind: CreatableKind,
  name: string,
  problem: string | null = null,
) =>
  store.set({
    key: ++started,
    place: directoryKey(directory),
    directory,
    target: null,
    kind,
    name,
    problem,
  });

export const startRenaming = (place: EntryRef | null, directory: EntryRef, entry: Entry) =>
  store.set({ key: ++started, place: directoryKey(place), directory, ...renameDraft(entry) });

export const isNaming = (naming: Naming) => store.get() === naming;

export const endNaming = (naming: Naming) => {
  if (isNaming(naming)) store.set(null);
};

export const useNaming = (place: EntryRef | null) => {
  const key = directoryKey(place);
  return useStore(store, (naming) => (naming?.place === key ? naming : null));
};

export const useNamingCleanup = (
  place: EntryRef | null,
  naming: Naming | null,
  entries: ReadonlyArray<Entry> | undefined,
) => {
  const { mutations } = useStarlight();
  const isSaving = useIsMutating({ mutationKey: mutations.nameEntry().mutationKey }) > 0;
  const key = directoryKey(place);
  useEffect(
    () => () => {
      if (store.get()?.place === key) store.set(null);
    },
    [key],
  );
  const target = naming?.target ? entryKey(naming.target) : null;
  const isGone = target !== null && entries?.every(({ ref }) => entryKey(ref) !== target);
  useEffect(() => {
    if (naming && isGone && !isSaving) endNaming(naming);
  }, [naming, isGone, isSaving]);
};
