import { cn } from "@starlight/ui";
import {
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { glide, GLIDE_MS } from "#renderer/lib/glide.ts";

const TopContext = createContext<RefObject<HTMLDivElement | null> | null>(null);

interface TopProps {
  readonly className: string;
  readonly children: ReactNode;
}

export const ComposerTrayTop = ({ className, children }: TopProps) => (
  <div className="flex min-h-0 flex-col [clip-path:inset(-100dvh_-1rem_-0.25rem)]">
    <div ref={use(TopContext)} className={cn("flex min-h-0 flex-col", className)}>
      {children}
    </div>
  </div>
);

interface Settled {
  readonly key: string | null;
  readonly height: number;
}

interface Props {
  readonly open: boolean;
  readonly motion: "reveal" | "slide";
  readonly contentKey: string | null;
  readonly children: ReactNode;
  readonly onHeightChange: (height: number) => void;
  readonly onClosed: () => void;
}

export const ComposerTray = ({ open, motion, contentKey, children, onHeightChange, onClosed }: Props) => {
  const [initialKey] = useState(contentKey);
  const [lastToggle, setLastToggle] = useState({ open, key: contentKey });
  if (open !== lastToggle.open) setLastToggle({ open, key: contentKey });
  const slides = motion === "slide";
  const fadesIn = contentKey !== (slides ? lastToggle.key : initialKey);

  const panel = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const settled = useRef<Settled | null>(null);
  const measure = useEffectEvent(() => {
    if (!panel.current || !content.current) return;
    const previous = settled.current;
    const next = open ? { key: contentKey, height: panel.current.offsetHeight } : { key: null, height: 0 };
    settled.current = next;
    if (next.height === previous?.height) return;
    if (previous) {
      const growth = next.height - previous.height;
      glide(panel.current, growth, "add");
      const opensOrCloses = previous.key === null || next.key === null;
      if (!slides || !opensOrCloses) glide(content.current, -growth, "add");
      if (top.current && next.key === previous.key) glide(top.current, growth, "add");
    }
    onHeightChange(next.height);
  });
  useLayoutEffect(() => measure());
  useEffect(() => {
    if (!open || !panel.current) return;
    const observer = new ResizeObserver(() => flushSync(() => measure()));
    observer.observe(panel.current);
    return () => observer.disconnect();
  }, [open]);

  const closed = useEffectEvent(onClosed);
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => closed(), GLIDE_MS);
    return () => clearTimeout(timer);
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
          <div ref={content} className={cn("relative", !open && !slides && "-translate-y-full")}>
            <div
              key={contentKey}
              className={cn(
                "pointer-events-auto transition-opacity duration-150 motion-reduce:transition-none",
                fadesIn && "starting:opacity-0",
                !open && !slides && "opacity-0",
              )}
            >
              <TopContext value={top}>{children}</TopContext>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
