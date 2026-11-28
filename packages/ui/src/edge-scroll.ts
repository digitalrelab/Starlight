const EDGE = 64;
const PIXELS_PER_MS = 1.5;
const MAX_FRAME_MS = 32;

const scrollerOf = (element: HTMLElement) => {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowX)) return node;
  }
  return document.documentElement;
};

const pull = (distance: number) => Math.min(1, Math.max(0, 1 - distance / EDGE)) ** 2;

export const scrollAtEdges = (element: HTMLElement, pointerX: () => number, onFrame: () => void) => {
  const scroller = scrollerOf(element);
  let last = performance.now();
  let pending = 0;
  let frame = requestAnimationFrame(function tick(now) {
    frame = requestAnimationFrame(tick);
    const { left, right } = scroller.getBoundingClientRect();
    const speed = (pull(right - pointerX()) - pull(pointerX() - left)) * PIXELS_PER_MS;
    pending += speed * Math.min(now - last, MAX_FRAME_MS);
    last = now;
    const pixels = Math.trunc(pending);
    pending -= pixels;
    if (pixels !== 0) scroller.scrollLeft += pixels;
    onFrame();
  });
  return () => cancelAnimationFrame(frame);
};
