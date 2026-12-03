import { cn, GLIDE_MS } from "@starlight/ui";
import { type ReactElement, type ReactNode, useEffect, useEffectEvent, useState } from "react";
import { SmoothHeight } from "#renderer/lib/smooth-height.tsx";

interface Props {
  readonly open: boolean;
  readonly framed: boolean;
  readonly contentKey: string | null;
  readonly notice: ReactElement | null;
  readonly children: ReactNode;
  readonly onClosed: () => void;
}

export const trayFrame = (framed: boolean) =>
  cn(
    "relative isolate before:pointer-events-none before:absolute before:-inset-2.5 before:-z-10 before:rounded-[calc(var(--radius-xl)+--spacing(2.5))] before:border before:border-selected/70 before:bg-selected/40 before:opacity-0 before:transition-opacity before:duration-200 motion-reduce:before:transition-none",
    framed && "before:opacity-100",
  );

export const ComposerTray = ({ open, framed, contentKey, notice, children, onClosed }: Props) => {
  const hasNotice = notice !== null;
  const [keys, setKeys] = useState<{ shown: string | null; replaced: string | null }>({
    shown: contentKey,
    replaced: null,
  });
  if (keys.shown !== contentKey) setKeys({ shown: contentKey, replaced: keys.shown });

  const closed = useEffectEvent(onClosed);
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => closed(), GLIDE_MS);
    return () => clearTimeout(timer);
  }, [open]);

  return (
    <SmoothHeight
      trigger={open ? `${contentKey} ${hasNotice}` : null}
      anchor="top"
      inert={!open}
      className={cn(
        "relative mx-4 overflow-clip rounded-t-xl before:absolute before:inset-x-0 before:top-0 before:-bottom-px before:rounded-t-xl before:border before:border-default before:bg-surface-raised/50",
        framed && "before:hidden",
        !open && "h-0",
      )}
    >
      <div className="relative flex max-h-[min(30rem,50dvh)] shrink-0 flex-col">
        <div
          key={contentKey}
          className={cn(
            "flex min-h-0 flex-col",
            keys.replaced !== null &&
              "transition-opacity duration-150 motion-reduce:transition-none starting:opacity-0",
          )}
        >
          {children}
        </div>
        {hasNotice ? (
          <div className={cn("shrink-0", contentKey !== null && "border-t border-default")}>{notice}</div>
        ) : null}
      </div>
    </SmoothHeight>
  );
};
