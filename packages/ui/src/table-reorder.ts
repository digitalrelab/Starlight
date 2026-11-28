import type { CSSProperties, PointerEvent } from "react";
import { clamp } from "./clamp.ts";
import { trackDrag } from "./drag.ts";
import { scrollAtEdges } from "./edge-scroll.ts";

const THRESHOLD = 8;
const LIFTED_OPACITY = "0.35";

const shiftVar = (column: number) => `--table-shift-${column}`;
const opacityVar = (column: number) => `--table-opacity-${column}`;

export const reorderStyle = (column: number): CSSProperties => ({
  translate: `var(${shiftVar(column)})`,
  opacity: `var(${opacityVar(column)})`,
});

const slotOf = (cell: HTMLElement) => ({
  column: Number(cell.dataset["column"]),
  left: cell.offsetLeft,
  width: cell.offsetWidth,
});

const cellsSettled = (root: HTMLElement) =>
  Promise.allSettled(
    Array.from(root.querySelectorAll("[data-column]"), (cell) => cell.getAnimations())
      .flat()
      .map(({ finished }) => finished),
  );

export const reorderColumn = (event: PointerEvent<HTMLElement>, onReorder: (target: number) => void) => {
  const cell = event.currentTarget;
  const root = cell.closest<HTMLElement>("[data-table]");
  if (event.button !== 0 || event.defaultPrevented || !root || "reordering" in root.dataset) return;

  const source = slotOf(cell);
  const slots = Array.from(root.querySelectorAll<HTMLElement>("[data-movable]"), slotOf);
  const others = slots.filter(({ column }) => column !== source.column);
  if (others.length === 0) return;

  const start = Math.min(...slots.map(({ left }) => left));
  const end = Math.max(...slots.map(({ left, width }) => left + width));
  const from = slots.findIndex(({ column }) => column === source.column);
  const grip = event.clientX - root.getBoundingClientRect().left;
  let pointerX = event.clientX;
  let to = from;
  let stopScrolling = () => {};

  const arrange = (next: number) => {
    if (next === to) return;
    to = next;
    let edge = start;
    for (const slot of others.toSpliced(to, 0, source)) {
      root.style.setProperty(shiftVar(slot.column), `${edge - slot.left}px`);
      edge += slot.width;
    }
  };

  const follow = () => {
    const travel = pointerX - root.getBoundingClientRect().left - grip;
    const left = clamp(source.left + travel, start, end - source.width);
    const leading = left > source.left ? left + source.width : left;
    cell.style.setProperty(shiftVar(source.column), `${left - source.left}px`);
    arrange(others.filter((slot) => slot.left + slot.width / 2 < leading).length);
  };

  const land = async () => {
    cell.style.transition = "";
    cell.style.removeProperty(shiftVar(source.column));
    cell.style.removeProperty(opacityVar(source.column));
    root.style.removeProperty(opacityVar(source.column));
    await cellsSettled(root);
    delete root.dataset["reordering"];
    delete cell.dataset["lifted"];
    for (const { column } of slots) root.style.removeProperty(shiftVar(column));
    const target = slots[to];
    if (target && to !== from) onReorder(target.column);
  };

  trackDrag(event, {
    cursor: "grabbing",
    threshold: THRESHOLD,
    onStart: () => {
      root.dataset["reordering"] = "";
      cell.dataset["lifted"] = "";
      cell.style.transition = "none";
      cell.style.setProperty(opacityVar(source.column), "1");
      root.style.setProperty(opacityVar(source.column), LIFTED_OPACITY);
      stopScrolling = scrollAtEdges(() => ({ within: root, pointer: { x: pointerX } }), follow);
    },
    onMove: (clientX) => {
      pointerX = clientX;
    },
    onEnd: (committed) => {
      stopScrolling();
      if (committed) follow();
      else arrange(from);
      void land();
    },
  });
};
