import { draggable, dropTargetForElements } from "@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter";
import type { DropTargetRecord, Input } from "@atlaskit/pragmatic-drag-and-drop/types";
import { disableNativeDragPreview } from "@atlaskit/pragmatic-drag-and-drop/utils/disable-native-drag-preview";
import { type Crumb, type Entry, type EntryBatch, entryKey } from "@starlight/client";
import { type RefObject, useEffect, useEffectEvent, useRef } from "react";
import type { TrailOf } from "#renderer/features/files/contents.ts";
import { byFolder } from "#renderer/features/files/by-folder.ts";
import { selectedEntries, selectionId } from "#renderer/features/browser/selection.ts";
import type { SelectionStore } from "#renderer/lib/selection.ts";

interface ListingScope {
  readonly trailOf: TrailOf;
  readonly entries: ReadonlyArray<Entry>;
  readonly selection: SelectionStore;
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

const carry = ({ trailOf, entries, selection }: ListingScope, entry: Entry): Carried => {
  const carried = selection.has(selectionId(entry)) ? selectedEntries(selection, entries) : [entry];
  return byFolder(carried, trailOf).map((batch) => ({
    directory: batch.directory,
    entries: batch.entries.map(({ name, sourceKey }) => ({ name, sourceKey })),
    keys: new Set(batch.entries.map(({ ref }) => entryKey(ref))),
  }));
};

const pointerWithin =
  (element: Element, gap: number) =>
  ({ input }: { input: Input }) => {
    const { left, top, right, bottom } = element.getBoundingClientRect();
    const { clientX: x, clientY: y } = input;
    return x >= left - gap && x <= right + gap && y >= top - gap && y <= bottom + gap;
  };

const useDropTarget = (ref: RefObject<HTMLElement | null>, read: (() => Destination) | null, gap: number) => {
  const destination = useEffectEvent(() => read?.());
  const enabled = read !== null;
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    return dropTargetForElements({
      element,
      getIsSticky: pointerWithin(element, gap),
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
  }, [ref, enabled, gap]);
};

export const useTrailTarget = (ref: RefObject<HTMLElement | null>, trail: ReadonlyArray<Crumb>, gap = 0) => {
  const folder = trail.at(-1);
  useDropTarget(ref, folder ? () => ({ folder, trail }) : null, gap);
};

interface TransferOptions {
  readonly movable: boolean;
  readonly gap: number;
}

export const useTransfer = (entry: Entry, scope: ReadScope, { movable, gap }: TransferOptions) => {
  const ref = useRef<HTMLDivElement>(null);
  const getData = useEffectEvent(() => ({ [CARRIED]: carry(scope(), entry) }));
  const canDrag = useEffectEvent(() => scope().trailOf(entry).length > 0);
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
          trail: [...scope().trailOf(entry), entry],
          onSpring: () => scope().onSpring?.(entry),
        })
      : null,
    gap,
  );
  return ref;
};
