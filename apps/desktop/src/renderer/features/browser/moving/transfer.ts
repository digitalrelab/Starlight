import { draggable, dropTargetForElements } from "@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter";
import type { DropTargetRecord } from "@atlaskit/pragmatic-drag-and-drop/types";
import { disableNativeDragPreview } from "@atlaskit/pragmatic-drag-and-drop/utils/disable-native-drag-preview";
import { type Crumb, type Entry, type EntryBatch, entryKey } from "@starlight/client";
import { type RefObject, useEffect, useEffectEvent, useRef } from "react";
import type { FolderOf } from "#renderer/features/files/contents.ts";
import { byFolder } from "#renderer/features/browser/by-folder.ts";
import { selectedEntries, selectionId } from "#renderer/features/browser/selection.ts";
import type { SelectionStore } from "#renderer/lib/selection.ts";

interface ListingScope {
  readonly folderOf: FolderOf;
  readonly entries: ReadonlyArray<Entry>;
  readonly selection: SelectionStore;
  readonly trail?: ReadonlyArray<Crumb>;
  readonly onSpring?: (folder: Entry) => void;
}

export type ReadScope = () => ListingScope;

interface CarriedBatch extends EntryBatch {
  readonly keys: ReadonlySet<string>;
}

export type Carried = ReadonlyArray<CarriedBatch>;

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

export const countOf = (batches: ReadonlyArray<EntryBatch>) =>
  batches.reduce((total, { entries }) => total + entries.length, 0);

export const batchHolding = (carried: Carried, trail: ReadonlyArray<Crumb>) =>
  carried.find(({ keys }) => trail.some(({ ref }) => keys.has(entryKey(ref))));

export const batchesOutside = (carried: Carried, { ref }: Pick<Crumb, "ref">) =>
  carried.filter(({ directory }) => entryKey(directory) !== entryKey(ref));

const carry = ({ folderOf, entries, selection }: ListingScope, entry: Entry): Carried => {
  const carried = selection.has(selectionId(entry)) ? selectedEntries(selection, entries) : [entry];
  return byFolder(carried, folderOf).map((batch) => ({
    directory: batch.directory,
    entries: batch.entries.map(({ name, sourceKey }) => ({ name, sourceKey })),
    keys: new Set(batch.entries.map(({ ref }) => entryKey(ref))),
  }));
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
          batchesOutside(carried, into.folder).length > 0 &&
          !batchHolding(carried, into.trail)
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
  const canDrag = useEffectEvent(() => scope().folderOf(entry) !== null);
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
