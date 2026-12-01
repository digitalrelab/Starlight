import { cn, GLIDE_MS, useHasChanged } from "@starlight/ui";
import { type ReactNode, useEffect, useEffectEvent } from "react";
import { SmoothHeight } from "#renderer/lib/smooth-height.tsx";

interface Props {
  readonly open: boolean;
  readonly contentKey: string | null;
  readonly notice: ReactNode;
  readonly children: ReactNode;
  readonly onClosed: () => void;
}

export const ComposerTray = ({ open, contentKey, notice, children, onClosed }: Props) => {
  const contentChanged = useHasChanged(contentKey);
  const hasNotice = notice !== null;
  const noticeChanged = useHasChanged(hasNotice);
  const fade = cn("transition-opacity duration-150 motion-reduce:transition-none", !open && "opacity-0");

  const closed = useEffectEvent(onClosed);
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => closed(), GLIDE_MS);
    return () => clearTimeout(timer);
  }, [open]);

  return (
    <SmoothHeight
      trigger={open ? `${contentKey} ${hasNotice}` : null}
      inert={!open}
      className={cn(
        "relative mx-4 overflow-clip rounded-t-xl before:absolute before:inset-x-0 before:top-0 before:-bottom-px before:rounded-t-xl before:border before:border-default before:bg-surface-raised/50",
        !open && "h-0",
      )}
    >
      <div className="relative flex max-h-[min(30rem,50dvh)] shrink-0 flex-col">
        <div
          key={contentKey}
          className={cn("flex min-h-0 flex-col", fade, contentChanged && "starting:opacity-0")}
        >
          {children}
        </div>
        {hasNotice ? (
          <div
            className={cn(
              "shrink-0",
              contentKey !== null && "border-t border-default",
              fade,
              noticeChanged && "starting:opacity-0",
            )}
          >
            {notice}
          </div>
        ) : null}
      </div>
    </SmoothHeight>
  );
};
