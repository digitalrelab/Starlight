const EDGE = 64;
const PIXELS_PER_MS = 1.5;
const MAX_FRAME_MS = 32;

const scrollerOf = (element: HTMLElement | null): HTMLElement | null =>
  !element || /auto|scroll/.test(getComputedStyle(element).overflowX)
    ? element
    : scrollerOf(element.parentElement);

const pull = (distance: number) => Math.min(1, Math.max(0, 1 - distance / EDGE)) ** 2;

const speedAt = (x: number, scroller: HTMLElement) => {
  const { left, right } = scroller.getBoundingClientRect();
  return (pull(right - x) - pull(x - left)) * PIXELS_PER_MS;
};

export const scrollAtEdges = (element: HTMLElement, pointerX: () => number, onFrame: () => void) => {
  const scroller = scrollerOf(element);
  let last = performance.now();
  let pending = 0;
  let frame = requestAnimationFrame(function tick(now) {
    frame = requestAnimationFrame(tick);
    if (scroller) pending += speedAt(pointerX(), scroller) * Math.min(now - last, MAX_FRAME_MS);
    last = now;
    const pixels = Math.trunc(pending);
    pending -= pixels;
    if (scroller && pixels !== 0) scroller.scrollLeft += pixels;
    onFrame();
  });
  return () => cancelAnimationFrame(frame);
};
