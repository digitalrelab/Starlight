import { LinkSquare02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { cn, IconButton } from "@starlight/ui";
import type { ComponentProps } from "react";

interface Props extends ComponentProps<"div"> {
  readonly onOpen: (() => void) | undefined;
}

export const EmbedBar = ({ onOpen, className, children, ...props }: Props) => (
  <div
    className={cn(
      "absolute top-1 right-1 z-10 flex gap-0.5 rounded-full bg-surface-overlay p-0.5 opacity-0 shadow-overlay transition-opacity group-focus-within/embed:opacity-100 group-hover/embed:opacity-100 group-engaged/embed:opacity-100",
      className,
    )}
    {...props}
  >
    {onOpen ? <IconButton size="sm" icon={LinkSquare02Icon} label="Open" onClick={onOpen} /> : null}
    {children}
  </div>
);
