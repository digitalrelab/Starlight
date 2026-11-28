import type { Point } from "./pointer.ts";

const EDGE = 96;
const SPEED = 1.5;
const MAX_FRAME_MS = 32;

const AXES = {
  x: {
    start: "left",
    end: "right",
    offset: "scrollLeft",
    content: "scrollWidth",
    visible: "clientWidth",
    overflow: "overflowX",
  },
  y: {
    start: "top",
    end: "bottom",
    offset: "scrollTop",
    content: "scrollHeight",
    visible: "clientHeight",
    overflow: "overflowY",
  },
} as const;

type Axis = keyof typeof AXES;

const scrolls = (element: Element, axis: Axis) => {
  const { content, visible, overflow } = AXES[axis];
  return element[content] > element[visible] && /auto|scroll/.test(getComputedStyle(element)[overflow]);
};

const scrollerAt = (from: Element | null, axis: Axis) => {
  let element = from;
  while (element && !scrolls(element, axis)) element = element.parentElement;
  return element;
};

const depth = (distance: number) => Math.min(1 - distance / EDGE, 1) ** 2;

const pull = (fromStart: number, fromEnd: number) => {
  if (fromStart < EDGE) return -depth(fromStart);
  return fromEnd < EDGE ? depth(fromEnd) : 0;
};

export const scrollAtEdges = (pointerOf: () => Point) => {
  const pending = { x: 0, y: 0 };
  let last = performance.now();

  const scroll = (axis: Axis, pointer: Point, hit: Element | null, elapsed: number) => {
    const scroller = scrollerAt(hit, axis);
    if (!scroller) return;
    const { start, end, offset } = AXES[axis];
    const bounds = scroller.getBoundingClientRect();
    pending[axis] += pull(pointer[axis] - bounds[start], bounds[end] - pointer[axis]) * SPEED * elapsed;
    const pixels = Math.trunc(pending[axis]);
    pending[axis] -= pixels;
    if (pixels !== 0) scroller[offset] += pixels;
  };

  let frame = requestAnimationFrame(function tick(now) {
    frame = requestAnimationFrame(tick);
    const elapsed = Math.min(now - last, MAX_FRAME_MS);
    last = now;
    const pointer = pointerOf();
    const hit = document.elementFromPoint(pointer.x, pointer.y);
    scroll("x", pointer, hit, elapsed);
    scroll("y", pointer, hit, elapsed);
  });
  return () => cancelAnimationFrame(frame);
};
