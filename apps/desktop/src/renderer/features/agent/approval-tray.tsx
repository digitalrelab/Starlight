import type { Approval } from "@starlight/client";
import { cn } from "@starlight/ui";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { glide, GLIDE_MS } from "#renderer/lib/glide.ts";
import { ApprovalCard } from "./approval-card.tsx";

interface Props {
  readonly chatId: string;
  readonly approvals: ReadonlyArray<Approval>;
  readonly onHeightChange: (height: number) => void;
}

export const ApprovalTray = ({ chatId, approvals, onHeightChange }: Props) => {
  const open = approvals.length > 0;
  const [shown, setShown] = useState(approvals);
  if (open && approvals !== shown) setShown(approvals);
  const [approval, ...others] = shown;

  const [expanded, setExpanded] = useState<string | null>(null);

  const tray = useRef<HTMLDivElement>(null);
  const height = useRef<number | null>(null);
  const measure = useEffectEvent(() => {
    const previous = height.current;
    const next = open && tray.current ? tray.current.offsetHeight : 0;
    if (next === previous) return;
    height.current = next;
    if (tray.current && previous !== null) glide(tray.current, next - previous, "add");
    onHeightChange(next);
  });
  useLayoutEffect(() => measure());
  useEffect(() => {
    if (!open || !tray.current) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(tray.current);
    return () => observer.disconnect();
  }, [open]);

  if (!approval) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-full [clip-path:inset(-100dvh_0_-0.75rem)]">
      <div
        ref={tray}
        inert={!open}
        className={cn(
          "relative flow-root px-4 transition-[visibility] before:absolute before:inset-x-0 before:-top-8 before:h-dvh before:bg-linear-to-b before:from-transparent before:to-(--background-color-surface) before:to-[2rem] motion-reduce:transition-none",
          !open && "invisible translate-y-full",
        )}
        style={{ transitionDuration: `${GLIDE_MS}ms` }}
      >
        <div className="relative -mb-3 before:absolute before:inset-x-0 before:top-0 before:h-dvh before:rounded-t-xl before:border before:border-default before:bg-surface-raised/50">
          <ApprovalCard
            key={approval.id}
            chatId={chatId}
            approval={approval}
            others={others.length}
            showsChanges={expanded === approval.id}
            onShowChanges={(shows) => setExpanded(shows ? approval.id : null)}
          />
        </div>
      </div>
    </div>
  );
};
