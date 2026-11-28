import { cn } from "cn";
import type { ComponentProps } from "react";

export const FloatingBar = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={cn(
      "absolute bottom-4 flex items-center gap-1 rounded-xl border border-default bg-surface-overlay p-1.5 shadow-overlay",
      className,
    )}
    {...props}
  />
);
