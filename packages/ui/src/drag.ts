import type { PointerEvent } from "react";

const PRIMARY_BUTTON_MASK = 1;

interface Drag {
  readonly cursor: string;
  readonly threshold?: number;
  readonly onStart: () => void;
  readonly onMove: (clientX: number) => void;
  readonly onEnd: (committed: boolean) => void;
}

export const trackDrag = (
  { currentTarget: handle, pointerId, clientX: origin }: PointerEvent<HTMLElement>,
  { cursor, threshold = 0, onStart, onMove, onEnd }: Drag,
) => {
  const tracking = new AbortController();
  const { signal } = tracking;
  let dragging = false;

  const start = () => {
    dragging = true;
    handle.setPointerCapture(pointerId);
    document.documentElement.style.cursor = cursor;
    onStart();
  };

  const end = (committed: boolean) => {
    tracking.abort();
    if (!dragging) return;
    document.documentElement.style.cursor = "";
    onEnd(committed);
  };

  const listen = (
    type: "pointermove" | "pointerup" | "pointercancel",
    listener: (event: globalThis.PointerEvent) => void,
  ) => window.addEventListener(type, (event) => event.pointerId === pointerId && listener(event), { signal });

  listen("pointermove", ({ buttons, clientX }) => {
    if (!(buttons & PRIMARY_BUTTON_MASK) || !handle.isConnected) return end(false);
    if (!dragging) {
      if (Math.abs(clientX - origin) < threshold) return;
      start();
    }
    onMove(clientX);
  });
  listen("pointerup", () => end(true));
  listen("pointercancel", () => end(false));
  window.addEventListener("contextmenu", () => end(false), { capture: true, signal });
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !dragging) return;
      event.preventDefault();
      event.stopPropagation();
      end(false);
    },
    { capture: true, signal },
  );

  if (threshold === 0) start();
};
