import { draggable, dropTargetForElements } from "@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter";
import type { DropTargetRecord } from "@atlaskit/pragmatic-drag-and-drop/types";
import { disableNativeDragPreview } from "@atlaskit/pragmatic-drag-and-drop/utils/disable-native-drag-preview";
import { type Crumb, type Entry, type EntryIdentity, type EntryRef, entryKey } from "@starlight/client";
import { type RefObject, useEffect, useEffectEvent, useRef } from "react";
import { selectedEntries, selectionId } from "#renderer/features/browser/selection.ts";
import type { SelectionStore } from "#renderer/lib/selection.ts";

interface ListingScope {
  readonly directory: EntryRef | null;
  readonly entries: ReadonlyArray<Entry>;
  readonly selection: SelectionStore;
  readonly trail?: ReadonlyArray<Crumb>;
  readonly onSpring?: (folder: Entry) => void;
}

export type ReadScope = () => ListingScope;

export interface Carried {
  readonly directory: EntryRef;
  readonly entries: ReadonlyArray<EntryIdentity>;
  readonly keys: ReadonlySet<string>;
}

interface Destination {
  readonly folder: Crumb;
  readonly trail: ReadonlyArray<Crumb>;
  readonly onSpring?: () => void;
}

type Data = Record<string | symbol, unknown>;

const CARRIED = Symbol("carried");
const DESTINATION = Symbol("destination");

export const carriedOf = (data: Data) => data[CARRIED] as Carried | undefined;

export const destinationOf = (target: DropTargetRecord | undefined) =>
  target?.data[DESTINATION] as Destination | undefined;

export const holdsAny = ({ keys }: Carried, trail: ReadonlyArray<Crumb>) =>
  trail.some(({ ref }) => keys.has(entryKey(ref)));

const carry = ({ directory, entries, selection }: ListingScope, entry: Entry): Carried | undefined => {
  if (!directory) return undefined;
  const carried = selection.has(selectionId(entry)) ? selectedEntries(selection, entries) : [entry];
  return {
    directory,
    entries: carried.map(({ name, sourceKey }) => ({ name, sourceKey })),
    keys: new Set(carried.map(({ ref }) => entryKey(ref))),
  };
};

const useDropTarget = (ref: RefObject<HTMLElement | null>, read: (() => Destination) | null) => {
  const destination = useEffectEvent(() => read?.());
  const enabled = read !== null;
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    return dropTargetForElements({
      element,
      canDrop: ({ source }) => {
        const carried = carriedOf(source.data);
        const into = destination();
        return (
          carried !== undefined &&
          into !== undefined &&
          entryKey(into.folder.ref) !== entryKey(carried.directory) &&
          !holdsAny(carried, into.trail)
        );
      },
      getData: () => ({ [DESTINATION]: destination() }),
    });
  }, [ref, enabled]);
};

export const useTrailTarget = (ref: RefObject<HTMLElement | null>, trail: ReadonlyArray<Crumb>) => {
  const folder = trail.at(-1);
  useDropTarget(ref, folder ? () => ({ folder, trail }) : null);
};

export const useTransfer = (entry: Entry, scope: ReadScope, movable: boolean) => {
  const ref = useRef<HTMLDivElement>(null);
  const getData = useEffectEvent(() => ({ [CARRIED]: carry(scope(), entry) }));
  const canDrag = useEffectEvent(() => scope().directory !== null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !movable) return;
    return draggable({
      element,
      canDrag: () => canDrag(),
      getInitialData: () => getData(),
      onGenerateDragPreview: disableNativeDragPreview,
    });
  }, [movable]);
  useDropTarget(
    ref,
    entry.kind === "directory"
      ? () => ({
          folder: entry,
          trail: [...(scope().trail ?? []), entry],
          onSpring: () => scope().onSpring?.(entry),
        })
      : null,
  );
  return ref;
};
