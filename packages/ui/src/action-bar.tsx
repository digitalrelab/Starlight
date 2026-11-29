import { cn } from "cn";
import type { ComponentProps } from "react";

export const ActionBar = ({ className, ...props }: ComponentProps<"div">) => (
  <div role="group" className={cn("-ml-1 flex h-control-sm gap-1", className)} {...props} />
);
