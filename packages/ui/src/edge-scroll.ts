import { clamp } from "./clamp.ts";

const EDGE = 64;
const PIXELS_PER_MS = 1.5;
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

interface EdgeScroll {
  readonly within: Element | null;
  readonly pointer: Readonly<Partial<Record<Axis, number>>>;
}

const scrolls = (element: Element, axis: Axis) => {
  const { content, visible, overflow } = AXES[axis];
  return element[content] > element[visible] && /auto|scroll/.test(getComputedStyle(element)[overflow]);
};

const scrollerOf = (element: Element | null, axis: Axis): Element | null =>
  !element || scrolls(element, axis) ? element : scrollerOf(element.parentElement, axis);

const pull = (distance: number) => clamp(1 - distance / EDGE, 0, 1) ** 2;

const createScroll = (axis: Axis) => {
  const { start, end, offset } = AXES[axis];
  let pending = 0;
  return ({ within, pointer: { [axis]: pointer } }: EdgeScroll, elapsed: number) => {
    if (pointer === undefined) return;
    const scroller = scrollerOf(within, axis);
    if (!scroller) return;
    const bounds = scroller.getBoundingClientRect();
    pending += (pull(bounds[end] - pointer) - pull(pointer - bounds[start])) * PIXELS_PER_MS * elapsed;
    const pixels = Math.trunc(pending);
    pending -= pixels;
    if (pixels !== 0) scroller[offset] += pixels;
  };
};

export const scrollAtEdges = (read: () => EdgeScroll, onFrame?: () => void) => {
  const scrollX = createScroll("x");
  const scrollY = createScroll("y");
  let last = performance.now();
  let frame = requestAnimationFrame(function tick(now) {
    frame = requestAnimationFrame(tick);
    const elapsed = Math.min(now - last, MAX_FRAME_MS);
    last = now;
    const edge = read();
    scrollX(edge, elapsed);
    scrollY(edge, elapsed);
    onFrame?.();
  });
  return () => cancelAnimationFrame(frame);
};
