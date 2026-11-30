import { cn } from "@starlight/ui";
import type { CSSProperties, Ref } from "react";
import { DOT_TILE } from "#renderer/features/agent/bouncing-dots.tsx";
import { LoadingPlaceholder } from "#renderer/features/agent/loading-placeholder.tsx";

interface Props {
  readonly ref: Ref<HTMLDivElement>;
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly showsDots?: boolean;
  readonly onReveal?: () => void;
}

export const PageSlot = ({ ref, className, style, showsDots = false, onReveal }: Props) => (
  <div className={cn("group/loading overflow-hidden", className)} style={style}>
    <LoadingPlaceholder showsDots={showsDots} />
    <div
      ref={ref}
      onAnimationEnd={onReveal}
      className={cn("absolute inset-0", showsDots && "group-has-data-loaded/loading:dot-reveal")}
      style={showsDots ? DOT_TILE : undefined}
    />
  </div>
);
