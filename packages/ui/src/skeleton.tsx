import { cn } from "cn";
import type { ComponentProps } from "react";

export const Skeleton = ({ className, ...props }: ComponentProps<"div">) => (
  <div aria-hidden className={cn("skeleton rounded-sm", className)} {...props} />
);
