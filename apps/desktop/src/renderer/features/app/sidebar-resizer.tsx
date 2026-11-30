import { cn, type ResizeHandleProps, useResize } from "@starlight/ui";
import type { CSSProperties } from "react";

const WIDTH = "--sidebar-width";

export const sidebarWidthStyle = (width: number) => ({ [WIDTH]: `${width}px` }) as CSSProperties;

export const SidebarResizer = ({ controls, ...resizable }: ResizeHandleProps) => {
  const separator = useResize(resizable, (size, handle) =>
    handle.closest<HTMLElement>("[data-shell]")?.style.setProperty(WIDTH, `${size}px`),
  );

  return (
    <div
      {...separator}
      aria-controls={controls}
      className={cn(
        "absolute inset-y-2 left-(--sidebar-width) z-10 w-2 -translate-x-1/2 cursor-col-resize touch-none outline-none app-no-drag",
        "after:absolute after:inset-y-0 after:right-1/2 after:w-px after:bg-(--text-color-subtlest) after:mask-y-from-75%",
        "after:opacity-0 after:transition-opacity after:duration-150",
        "hover:after:opacity-100 hover:after:delay-150",
        "focus-visible:after:bg-(--border-color-brand) focus-visible:after:opacity-100",
        "data-dragging:after:opacity-100 data-dragging:after:transition-none",
      )}
    />
  );
};
