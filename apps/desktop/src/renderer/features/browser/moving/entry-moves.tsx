import { monitorForElements } from "@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter";
import type { DragLocationHistory } from "@atlaskit/pragmatic-drag-and-drop/types";
import { combine } from "@atlaskit/pragmatic-drag-and-drop/utils/combine";
import { preventUnhandled } from "@atlaskit/pragmatic-drag-and-drop/utils/prevent-unhandled";
import { type Crumb, type EntryRef, entryKey } from "@starlight/client";
import { useEffect, useEffectEvent } from "react";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { listOf } from "#renderer/features/browser/layouts/events.ts";
import { describe, DragOverlay, follow, land, lift } from "./drag-overlay.tsx";
import { scrollAtEdges } from "./edge-scroll.ts";
import { type Point, pointOf, trackPointer } from "./pointer.ts";
import { type Carried, carriedOf, destinationOf } from "./transfer.ts";
import { useMoveEntries } from "./use-move-entries.ts";

const SPRING_MS = 600;
const DRAGGING = "data-dragging";
const OVER = "data-drop-over";

const companionsOf = (list: HTMLElement | null, source: HTMLElement) =>
  [...(list?.querySelectorAll("[aria-selected=true]") ?? [])].filter((element) => element !== source);

const MoveCaption = ({ name }: { readonly name: string }) => (
  <>
    <span className="text-subtle">Move to</span>
    <KindIcon kind="folder" className="shrink-0" />
    <span className="truncate font-medium text-default">{name}</span>
  </>
);

const monitorMoves = (move: (carried: Carried, into: Crumb) => void) => {
  let at: Point = { x: 0, y: 0 };
  let list: HTMLElement | null = null;
  let over: Element | undefined;
  let springing: ReturnType<typeof setTimeout> | undefined;
  let stopFollowing = () => {};

  const hover = (location?: DragLocationHistory) => {
    const target = location?.current.dropTargets[0];
    if (target?.element === over) return;
    clearTimeout(springing);
    over?.removeAttribute(OVER);
    over = target?.element;
    over?.setAttribute(OVER, "");
    const destination = destinationOf(target);
    describe(destination ? <MoveCaption name={destination.folder.name} /> : null);
    if (destination?.spring) springing = setTimeout(destination.spring, SPRING_MS);
  };

  const end = () => {
    hover();
    stopFollowing();
    list?.removeAttribute(DRAGGING);
    preventUnhandled.stop();
  };

  return combine(
    monitorForElements({
      canMonitor: ({ source }) => carriedOf(source.data) !== undefined,
      onDragStart: ({ source: { element, data }, location }) => {
        at = pointOf(location.current.input);
        preventUnhandled.start();
        list = listOf(element);
        const selected = element.getAttribute("aria-selected") === "true";
        lift({
          source: element,
          label: element.querySelector<HTMLElement>("[data-drag-label]"),
          companions: selected ? companionsOf(list, element) : [],
          count: carriedOf(data)?.names.length ?? 1,
          pointer: at,
        });
        list?.toggleAttribute(DRAGGING, selected);
        stopFollowing = combine(
          trackPointer((pointer) => {
            at = pointer;
            follow(pointer);
          }),
          scrollAtEdges(() => at),
        );
      },
      onDropTargetChange: ({ location }) => hover(location),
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

export const EntryMoves = ({ projectId, trail, onLeave }: Props) => {
  const moveEntries = useMoveEntries(projectId);
  const move = useEffectEvent((carried: Carried, into: Crumb) => {
    if (trail.some(({ ref }) => carried.keys.has(entryKey(ref)))) onLeave(carried.directory);
    void moveEntries(carried, into);
  });
  useEffect(() => monitorMoves((carried, into) => move(carried, into)), []);
  return <DragOverlay />;
};
