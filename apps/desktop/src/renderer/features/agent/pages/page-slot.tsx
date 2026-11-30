import { cn, Skeleton } from "@starlight/ui";
import type { CSSProperties, Ref } from "react";

interface Props {
  readonly ref: Ref<HTMLDivElement>;
  readonly className?: string;
  readonly style?: CSSProperties;
}

export const PageSlot = ({ ref, className, style }: Props) => (
  <div className={cn("group/page overflow-hidden", className)} style={style}>
    <Skeleton className="absolute inset-0 rounded-none group-has-data-loaded/page:hidden" />
    <div ref={ref} className="absolute inset-0" />
  </div>
);
