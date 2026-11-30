import { cn } from "@starlight/ui";
import type { ComponentProps } from "react";

export const EmbedBar = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={cn(
      "absolute top-1 right-1 z-10 flex gap-0.5 rounded-full bg-surface-overlay p-0.5 opacity-0 shadow-overlay transition-opacity group-focus-within/embed:opacity-100 group-hover/embed:opacity-100 group-engaged/embed:opacity-100",
      className,
    )}
    {...props}
  />
);
