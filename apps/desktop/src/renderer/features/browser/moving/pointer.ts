import { defineStore } from "#renderer/lib/store.ts";

export interface Point {
  readonly x: number;
  readonly y: number;
}

export const pointer = defineStore<Point>({ x: 0, y: 0 });

const update = ({ clientX, clientY }: Pick<MouseEvent, "clientX" | "clientY">) =>
  pointer.set({ x: clientX, y: clientY });

export const trackPointer = (start: Parameters<typeof update>[0]) => {
  const tracking = new AbortController();
  update(start);
  for (const type of ["dragenter", "dragover"] as const)
    window.addEventListener(type, update, { capture: true, signal: tracking.signal });
  return () => tracking.abort();
};
