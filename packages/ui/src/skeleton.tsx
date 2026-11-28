import { cn } from "cn";
import type { ComponentProps } from "react";

export const Skeleton = ({ className, ...props }: ComponentProps<"span">) => (
  <span aria-hidden className={cn("skeleton block rounded-sm", className)} {...props} />
);
