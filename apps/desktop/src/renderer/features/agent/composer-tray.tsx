import { cn } from "@starlight/ui";
import { type ReactNode, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { glide, GLIDE_MS } from "#renderer/lib/glide.ts";

interface Props {
  readonly open: boolean;
  readonly contentKey: string | null;
  readonly children: ReactNode;
  readonly onHeightChange: (height: number) => void;
}

export const ComposerTray = ({ open, contentKey, children, onHeightChange }: Props) => {
  const [initialKey] = useState(contentKey);

  const panel = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const height = useRef<number | null>(null);
  const measure = useEffectEvent(() => {
    if (!panel.current || !content.current) return;
    const previous = height.current;
    const next = open ? panel.current.offsetHeight : 0;
    if (next === previous) return;
    height.current = next;
    if (previous !== null) {
      glide(panel.current, next - previous, "add");
      glide(content.current, previous - next, "add");
    }
    onHeightChange(next);
  });
  useLayoutEffect(() => measure());
  useEffect(() => {
    if (!open || !panel.current) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(panel.current);
    return () => observer.disconnect();
  }, [open]);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-full -mb-3 flex h-dvh flex-col justify-end overflow-clip pb-3">
      <div
        ref={panel}
        inert={!open}
        className={cn(
          "relative px-4 transition-[visibility] before:absolute before:inset-x-0 before:-top-8 before:h-dvh before:bg-linear-to-b before:from-transparent before:to-(--background-color-surface) before:to-[2rem] motion-reduce:transition-none",
          !open && "invisible translate-y-full",
        )}
        style={{ transitionDuration: `${GLIDE_MS}ms` }}
      >
        <div className="relative [clip-path:inset(0_0_-100dvh)] before:absolute before:inset-x-0 before:top-0 before:h-dvh before:rounded-t-xl before:border before:border-default before:bg-surface-raised/50">
          <div ref={content} className={cn("relative", !open && "-translate-y-full")}>
            <div
              key={contentKey}
              className={cn(
                "pointer-events-auto transition-opacity duration-150 motion-reduce:transition-none",
                contentKey !== initialKey && "starting:opacity-0",
                !open && "opacity-0",
              )}
            >
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
