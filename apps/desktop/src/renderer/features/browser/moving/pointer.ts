import { defineStore } from "#renderer/lib/store.ts";

export interface Point {
  readonly x: number;
  readonly y: number;
}

export const pointer = defineStore<Point>({ x: 0, y: 0 });

type PointerInput = Pick<MouseEvent, "clientX" | "clientY">;

const update = ({ clientX, clientY }: PointerInput) => pointer.set({ x: clientX, y: clientY });

export const trackPointer = (start: PointerInput) => {
  const tracking = new AbortController();
  update(start);
  for (const type of ["dragenter", "dragover"] as const)
    window.addEventListener(type, update, { capture: true, signal: tracking.signal });
  return () => tracking.abort();
};
