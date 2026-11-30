import { cn, type ResizablePane, usePaneResize } from "@starlight/ui";

export const SidebarResizer = (sidebar: ResizablePane) => {
  const separator = usePaneResize(sidebar);

  return (
    <div
      {...separator}
      className={cn(
        "relative z-10 -mx-1 my-2 w-2 cursor-col-resize touch-none outline-none app-no-drag",
        "after:absolute after:inset-y-0 after:right-1/2 after:w-px after:bg-(--text-color-subtlest) after:mask-y-from-75%",
        "after:opacity-0 after:transition-opacity after:duration-150",
        "hover:after:opacity-100 hover:after:delay-150",
        "focus-visible:after:bg-(--border-color-brand) focus-visible:after:opacity-100",
        "data-dragging:after:opacity-100 data-dragging:after:transition-none",
      )}
    />
  );
};
