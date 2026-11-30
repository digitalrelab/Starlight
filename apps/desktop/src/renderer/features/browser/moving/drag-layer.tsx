import { monitorForElements } from "@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter";
import type { DropTargetRecord } from "@atlaskit/pragmatic-drag-and-drop/types";
import { combine } from "@atlaskit/pragmatic-drag-and-drop/utils/combine";
import { preventUnhandled } from "@atlaskit/pragmatic-drag-and-drop/utils/prevent-unhandled";
import type { Crumb, EntryRef } from "@starlight/client";
import { scrollAtEdges } from "@starlight/ui";
import { useEffect, useEffectEvent } from "react";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { listOf } from "#renderer/features/browser/layouts/events.ts";
import { DROP_OVER } from "#renderer/lib/drop-target.ts";
import { DragOverlay, land, lift, setCaption } from "./drag-overlay.tsx";
import { DRAGGING } from "./marks.ts";
import { pointer, trackPointer } from "./pointer.ts";
import { batchHolding, type Carried, carriedOf, countOf, destinationOf } from "./transfer.ts";
import { useMoveEntries } from "./use-move-entries.ts";

const SPRING_MS = 600;

const MoveCaption = ({ name }: { readonly name: string }) => (
  <>
    <span className="text-subtle">Move to</span>
    <KindIcon kind="folder" className="shrink-0" />
    <span className="truncate font-medium text-default">{name}</span>
  </>
);

const scrollUnderPointer = () =>
  scrollAtEdges(() => {
    const { x, y } = pointer.get();
    return { within: document.elementFromPoint(x, y), pointer: { x, y } };
  });

const monitorDrags = (move: (carried: Carried, into: Crumb) => void) => {
  let list: HTMLElement | null = null;
  let over: Element | undefined;
  let springing: ReturnType<typeof setTimeout> | undefined;
  let stopTracking = () => {};

  const hover = (target?: DropTargetRecord) => {
    if (target?.element === over) return;
    clearTimeout(springing);
    over?.removeAttribute(DROP_OVER);
    over = target?.element;
    over?.setAttribute(DROP_OVER, "");
    const destination = destinationOf(target);
    setCaption(destination ? <MoveCaption name={destination.folder.name} /> : null);
    if (destination?.onSpring) springing = setTimeout(destination.onSpring, SPRING_MS);
  };

  const end = () => {
    hover();
    stopTracking();
    list?.removeAttribute(DRAGGING);
    preventUnhandled.stop();
  };

  return combine(
    monitorForElements({
      canMonitor: ({ source }) => carriedOf(source.data) !== undefined,
      onDragStart: ({ source: { element, data }, location }) => {
        const count = countOf(carriedOf(data) ?? []);
        preventUnhandled.start();
        stopTracking = combine(trackPointer(location.current.input), scrollUnderPointer());
        list = listOf(element);
        lift(element, list, count);
        list?.toggleAttribute(DRAGGING, count > 1);
      },
      onDropTargetChange: ({ location }) => hover(location.current.dropTargets[0]),
      onDrop: ({ source, location }) => {
        const target = location.current.dropTargets[0];
        const carried = carriedOf(source.data);
        const destination = destinationOf(target);
        end();
        land(target?.element);
        if (carried && destination) move(carried, destination.folder);
      },
    }),
    end,
  );
};

interface Props {
  readonly projectId: string;
  readonly trail: ReadonlyArray<Crumb>;
  readonly onLeave: (directory: EntryRef) => void;
}

export const DragLayer = ({ projectId, trail, onLeave }: Props) => {
  const moveEntries = useMoveEntries(projectId);
  const move = useEffectEvent((carried: Carried, into: Crumb) => {
    const held = batchHolding(carried, trail);
    if (held) onLeave(held.directory);
    void moveEntries(carried, into);
  });
  useEffect(() => monitorDrags((carried, into) => move(carried, into)), []);
  return <DragOverlay />;
};
