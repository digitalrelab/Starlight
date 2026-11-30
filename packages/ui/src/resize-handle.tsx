import { cn } from "cn";
import type { KeyboardEvent, PointerEvent } from "react";
import { clamp } from "./clamp.ts";
import { trackDrag } from "./drag.ts";

const STEP = 16;
const COARSE_STEP = 64;

export const resizeHandleStyle = cn(
  "z-10 cursor-col-resize touch-none outline-none",
  "after:w-px after:opacity-0 after:duration-150",
  "focus-visible:after:bg-(--border-color-brand) focus-visible:after:opacity-100",
  "data-dragging:after:opacity-100 data-dragging:after:transition-none",
);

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
  const commit = (next: number) => {
    if (next !== size) onResize(next);
  };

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
        if (committed) commit(next);
        else preview(size, handle);
      },
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = event.shiftKey ? COARSE_STEP : STEP;
    const next = { ArrowLeft: size - step, ArrowRight: size + step, Home: min, End: max }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    if (event.currentTarget.dataset["dragging"] === undefined) commit(fit(next));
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

interface ResizeHandleProps extends Resizable {
  readonly controls: string;
  readonly className?: string;
}

export const ResizeHandle = ({ controls, className, ...resizable }: ResizeHandleProps) => {
  const separator = useResize(resizable, (size) => {
    const pane = document.getElementById(controls);
    if (pane) pane.style.width = `${size}px`;
  });

  return (
    <div
      {...separator}
      aria-controls={controls}
      className={cn(
        resizeHandleStyle,
        "relative -ml-1 w-3 shrink-0",
        "after:absolute after:inset-y-0 after:left-1 after:-ml-px after:bg-(--text-color-subtlest) after:mask-y-from-75%",
        "after:transition-opacity hover:after:opacity-100 hover:after:delay-150",
        className,
      )}
    />
  );
};
