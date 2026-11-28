import { draggable, dropTargetForElements } from "@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter";
import { disableNativeDragPreview } from "@atlaskit/pragmatic-drag-and-drop/utils/disable-native-drag-preview";
import type { DropTargetRecord } from "@atlaskit/pragmatic-drag-and-drop/types";
import { type Crumb, type Entry, type EntryRef, entryKey } from "@starlight/client";
import { type RefObject, useEffect, useEffectEvent, useRef } from "react";
import { type SelectionStore, selectedEntries, selectionId } from "#renderer/features/browser/selection.ts";

export interface Carried {
  readonly directory: EntryRef;
  readonly names: ReadonlyArray<string>;
  readonly keys: ReadonlySet<string>;
}

export type Carry = (entry: Entry) => Carried;

export interface Destination {
  readonly folder: Crumb;
  readonly within: ReadonlyArray<Crumb>;
  readonly spring?: (() => void) | undefined;
}

type Data = Record<string | symbol, unknown>;

const CARRIED = Symbol("carried");
const DESTINATION = Symbol("destination");

export const draggedStyle =
  "transition-opacity in-data-dragging:aria-selected:opacity-40 data-drag-source:opacity-40 data-drag-landing:invisible";

export const dropTargetStyle = "data-drop-over:ring-2 data-drop-over:ring-selected data-drop-over:ring-inset";

export const dragLabel = { "data-drag-label": "" } as const;

export const carriedOf = (data: Data) => data[CARRIED] as Carried | undefined;

export const destinationOf = (target: DropTargetRecord | undefined) =>
  target?.data[DESTINATION] as Destination | undefined;

export const carryFrom =
  (directory: EntryRef, entries: ReadonlyArray<Entry>, selection: SelectionStore): Carry =>
  (entry) => {
    const carried = selection.has(selectionId(entry)) ? selectedEntries(selection, entries) : [entry];
    return {
      directory,
      names: carried.map(({ name }) => name),
      keys: new Set(carried.map(({ ref }) => entryKey(ref))),
    };
  };

const accepts = ({ folder, within }: Destination, { directory, keys }: Carried) =>
  entryKey(folder.ref) !== entryKey(directory) &&
  ![...within, folder].some(({ ref }) => keys.has(entryKey(ref)));

export const useDropTarget = (ref: RefObject<HTMLElement | null>, destination: Destination | null) => {
  const acceptsDrag = useEffectEvent((data: Data) => {
    const carried = carriedOf(data);
    return destination !== null && carried !== undefined && accepts(destination, carried);
  });
  const getData = useEffectEvent(() => ({ [DESTINATION]: destination }));
  const enabled = destination !== null;
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    return dropTargetForElements({
      element,
      canDrop: ({ source }) => acceptsDrag(source.data),
      getData: () => getData(),
    });
  }, [ref, enabled]);
};

interface TransferOptions {
  readonly carry: Carry | null;
  readonly within?: ReadonlyArray<Crumb>;
  readonly spring?: (() => void) | undefined;
}

const ROOT: ReadonlyArray<Crumb> = [];

export const useTransfer = (entry: Entry, { carry, within = ROOT, spring }: TransferOptions) => {
  const ref = useRef<HTMLDivElement>(null);
  const getData = useEffectEvent(() => ({ [CARRIED]: carry?.(entry) }));
  const enabled = carry !== null;
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    return draggable({
      element,
      getInitialData: () => getData(),
      onGenerateDragPreview: disableNativeDragPreview,
    });
  }, [enabled]);
  useDropTarget(ref, entry.kind === "directory" ? { folder: entry, within, spring } : null);
  return ref;
};
