import { cn, GLIDE_MS, useHasChanged } from "@starlight/ui";
import { type ReactNode, useEffect, useEffectEvent } from "react";
import { SmoothHeight } from "#renderer/lib/smooth-height.tsx";

interface Props {
  readonly open: boolean;
  readonly contentKey: string | null;
  readonly children: ReactNode;
  readonly onClosed: () => void;
}

export const ComposerTray = ({ open, contentKey, children, onClosed }: Props) => {
  const contentChanged = useHasChanged(contentKey);

  const closed = useEffectEvent(onClosed);
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => closed(), GLIDE_MS);
    return () => clearTimeout(timer);
  }, [open]);

  return (
    <SmoothHeight
      trigger={open ? contentKey : null}
      inert={!open}
      className={cn(
        "relative mx-4 overflow-clip rounded-t-xl before:absolute before:inset-x-0 before:top-0 before:-bottom-px before:rounded-t-xl before:border before:border-default before:bg-surface-raised/50",
        !open && "h-0",
      )}
    >
      <div
        key={contentKey}
        className={cn(
          "relative flex max-h-[min(30rem,50dvh)] shrink-0 flex-col transition-opacity duration-150 motion-reduce:transition-none",
          contentChanged && "starting:opacity-0",
          !open && "opacity-0",
        )}
      >
        {children}
      </div>
    </SmoothHeight>
  );
};
