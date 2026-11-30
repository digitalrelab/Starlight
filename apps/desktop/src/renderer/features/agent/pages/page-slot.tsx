import { cn, Skeleton } from "@starlight/ui";
import type { CSSProperties, Ref } from "react";
import { BouncingDots, DOT_TILE } from "#renderer/features/agent/bouncing-dots.tsx";

interface Props {
  readonly ref: Ref<HTMLDivElement>;
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly showsDots?: boolean;
  readonly onReveal?: () => void;
}

export const PageSlot = ({ ref, className, style, showsDots = false, onReveal }: Props) => (
  <div className={cn("group/page overflow-hidden", className)} style={style}>
    {showsDots ? (
      <BouncingDots className="absolute inset-0 size-full transition-opacity duration-900 group-has-data-loaded/page:opacity-0" />
    ) : (
      <Skeleton className="absolute inset-0 rounded-none group-has-data-loaded/page:hidden" />
    )}
    <div
      ref={ref}
      onAnimationEnd={onReveal}
      className={cn("absolute inset-0", showsDots && "group-has-data-loaded/page:dot-reveal")}
      style={showsDots ? DOT_TILE : undefined}
    />
  </div>
);
