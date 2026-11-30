import { cn } from "cn";
import type { KeyboardEvent, PointerEvent } from "react";
import { clamp } from "./clamp.ts";
import { trackDrag } from "./drag.ts";

const STEP = 16;
const COARSE_STEP = 64;

export interface Resizable {
  readonly label: string;
  readonly size: number;
  readonly min: number;
  readonly max: number;
  readonly onResize: (size: number) => void;
  readonly onReset: () => void;
}

export const useResize = (
  { label, size, min, max, onResize, onReset }: Resizable,
  preview: (size: number, handle: HTMLElement) => void,
) => {
  const fit = (value: number) => Math.round(clamp(value, min, max));

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget;
    const startX = event.clientX;
    let next = size;

    trackDrag(event, {
      cursor: "col-resize",
      onStart: () => {
        handle.dataset["dragging"] = "";
      },
      onMove: (clientX) => {
        next = fit(size + clientX - startX);
        preview(next, handle);
      },
      onEnd: (committed) => {
        delete handle.dataset["dragging"];
        if (!committed) preview(size, handle);
        else if (next !== size) onResize(next);
      },
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = event.shiftKey ? COARSE_STEP : STEP;
    const next = { ArrowLeft: size - step, ArrowRight: size + step, Home: min, End: max }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    if (event.currentTarget.dataset["dragging"] === undefined) onResize(fit(next));
  };

  return {
    role: "separator",
    tabIndex: 0,
    "aria-label": label,
    "aria-orientation": "vertical",
    "aria-valuemin": min,
    "aria-valuemax": max,
    "aria-valuenow": size,
    onPointerDown,
    onKeyDown,
    onDoubleClick: onReset,
  } as const;
};

export interface ResizablePane extends Resizable {
  readonly controls: string;
}

export const usePaneResize = ({ controls, ...resizable }: ResizablePane) => {
  const separator = useResize(resizable, (size) => {
    const pane = document.getElementById(controls);
    if (pane) pane.style.width = `${size}px`;
  });
  return { ...separator, "aria-controls": controls };
};

export const ResizeHandle = (pane: ResizablePane) => {
  const separator = usePaneResize(pane);

  return (
    <div className="relative w-2 shrink-0">
      <div
        {...separator}
        className="peer absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 cursor-col-resize touch-none outline-none"
      />
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-2 left-1/2 w-0.5 -translate-x-1/2 rounded-full",
          "bg-linear-to-b from-transparent via-(--border-color-brand) to-transparent",
          "opacity-0 transition-opacity duration-150",
          "peer-hover:opacity-100 peer-hover:delay-300",
          "peer-focus-visible:opacity-100 peer-focus-visible:delay-0",
          "peer-data-dragging:opacity-100 peer-data-dragging:delay-0",
        )}
      />
    </div>
  );
};
