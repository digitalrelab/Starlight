import type { Approval } from "@starlight/client";
import { cn } from "@starlight/ui";
import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { glide } from "#renderer/lib/glide.ts";
import { ApprovalCard } from "./approval-card.tsx";

interface Props {
  readonly chatId: string;
  readonly approvals: ReadonlyArray<Approval>;
  readonly height: number | null;
  readonly onHeightChange: (height: number) => void;
}

export const ApprovalTray = ({ chatId, approvals, height, onHeightChange }: Props) => {
  const [approval, ...others] = approvals;
  const open = approval !== undefined;
  const [shown, setShown] = useState({ approval, others: others.length });
  if (open && (approval !== shown.approval || others.length !== shown.others)) {
    setShown({ approval, others: others.length });
  }

  const tray = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = tray.current;
    if (!open || !element) return onHeightChange(0);
    const observer = new ResizeObserver(() => flushSync(() => onHeightChange(element.offsetHeight)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [open, onHeightChange]);

  const lastHeight = useRef(height);
  useLayoutEffect(() => {
    const previous = lastHeight.current;
    lastHeight.current = height;
    if (tray.current && height !== null && previous !== null) glide(tray.current, height - previous, "add");
  }, [height]);

  if (!shown.approval) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-full [clip-path:inset(-100dvh_0_-0.75rem)]">
      <div
        ref={tray}
        inert={!open}
        className={cn(
          "relative flow-root px-4 transition-[visibility] duration-300 before:absolute before:inset-x-0 before:-top-8 before:-bottom-96 before:bg-linear-to-b before:from-transparent before:to-(--background-color-surface) before:to-[2rem] motion-reduce:transition-none",
          !open && "invisible translate-y-full",
        )}
      >
        <div className="relative -mb-3 before:absolute before:inset-0 before:-bottom-96 before:rounded-t-xl before:border before:border-default before:bg-surface-raised/50">
          <ApprovalCard
            key={shown.approval.id}
            chatId={chatId}
            approval={shown.approval}
            others={shown.others}
          />
        </div>
      </div>
    </div>
  );
};
