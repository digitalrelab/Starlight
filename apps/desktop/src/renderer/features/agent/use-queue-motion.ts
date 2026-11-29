import { useLayoutEffect, useRef } from "react";
import { glide } from "#renderer/lib/glide.ts";

interface Settled {
  readonly height: number;
  readonly rows: ReadonlyMap<HTMLElement, number>;
}

export const useQueueMotion = () => {
  const section = useRef<HTMLElement>(null);
  const header = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const settled = useRef<Settled>(null);

  useLayoutEffect(() => {
    if (!section.current || !header.current || !viewport.current || !list.current) return;
    const visibleEnd = viewport.current.scrollTop + viewport.current.clientHeight;
    const items = list.current.querySelectorAll<HTMLElement>(":scope > li");
    const rows = new Map([...items].map((item) => [item, visibleEnd - item.offsetTop]));
    const { offsetHeight: height } = section.current;
    const previous = settled.current;
    settled.current = { height, rows };
    if (!previous) return;
    const growth = height - previous.height;
    if (growth !== 0) glide(header.current, growth, "add");
    for (const [item, distance] of rows) {
      const moved = distance - (previous.rows.get(item) ?? distance - growth);
      if (moved !== 0) glide(item, moved, "add");
    }
  });

  return { section, header, viewport, list };
};
