import { cn, EASING, isStill } from "@starlight/ui";
import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { formatNumber } from "#renderer/lib/format.ts";
import { defineStore, useStore } from "#renderer/lib/store.ts";
import type { Point } from "./pointer.ts";

interface Landing {
  readonly rect: DOMRect;
  readonly settles: boolean;
}

interface Lift {
  readonly source: HTMLElement;
  readonly label: HTMLElement | null;
  readonly companions: ReadonlyArray<Element>;
  readonly count: number;
  readonly pointer: Point;
}

interface Lifted {
  readonly id: number;
  readonly shape: "card" | "chip";
  readonly source: HTMLElement;
  readonly home: HTMLElement;
  readonly replica: HTMLElement;
  readonly stack: ReadonlyArray<HTMLElement>;
  readonly count: number;
  readonly origin: DOMRect;
  readonly grip: Point;
  readonly landing: Landing | null;
}

const FAN = [
  { translate: "-6px 0", rotate: "-10deg" },
  { translate: "6px 0", rotate: "10deg" },
];
const HELD_SIZE = 128;
const LAND_SCALE = 0.5;
const MAX_TILT = 6;
const FULL_TILT_SPEED = 1.8;
const TILT_SMOOTHING = 0.2;
const LABEL_OFFSET = 16;
const CHIP_OFFSET = 12;
const CHIP_HEIGHT = 40;
const CHIP_PADDING = 12;
const CHIP_LIFT_SCALE = 0.85;
const VIEWPORT_MARGIN = 8;
const LIFT = { duration: 200, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" };
const SETTLE = { duration: 240, easing: EASING };
const BARE = { boxShadow: "none", backgroundColor: "transparent" };

const SOURCE = "data-drag-source";
const LANDING = "data-drag-landing";
const UNCLONED = ["role", "title", "data-index", "draggable"];

const OVERLAY = "pointer-events-none fixed top-0 left-0 z-drag will-change-transform";
const FILL = "*:relative! *:inset-0! *:size-full! *:transform-none!";
const COUNT =
  "flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-selected-bold px-1.5 text-xs font-medium text-inverse tabular-nums shadow-xs";

const lifted = defineStore<Lifted | null>(null);
const pointer = defineStore<Point>({ x: 0, y: 0 });
const caption = defineStore<ReactNode>(null);

let lifts = 0;

const replicaOf = (element: Element) => {
  const replica = element.cloneNode(true) as HTMLElement;
  for (const name of UNCLONED) replica.removeAttribute(name);
  return replica;
};

const stackOf = (companions: ReadonlyArray<Element>, count: number) =>
  FAN.slice(0, count - 1).map((_, index) => {
    const companion = companions[index];
    return companion ? replicaOf(companion) : document.createElement("div");
  });

const release = () => {
  const current = lifted.get();
  current?.source.removeAttribute(SOURCE);
  current?.source.removeAttribute(LANDING);
  lifted.set(null);
  caption.set(null);
};

export const lift = ({ source, label, companions, count, pointer: at }: Lift) => {
  release();
  const home = label ?? source;
  const origin = home.getBoundingClientRect();
  const replica = replicaOf(home);
  source.setAttribute(SOURCE, "");
  pointer.set(at);
  lifted.set({
    id: ++lifts,
    shape: label ? "chip" : "card",
    source,
    home,
    replica,
    stack: label ? [] : stackOf(companions, count),
    count,
    origin,
    grip: { x: at.x - origin.x, y: at.y - origin.y },
    landing: null,
  });
};

export const follow = pointer.set;

export const describe = caption.set;

export const land = (target: Element | undefined) => {
  const current = lifted.get();
  if (!current) return;
  const { source, home, origin } = current;
  const settles = !target && home.isConnected;
  if (settles) {
    source.removeAttribute(SOURCE);
    source.setAttribute(LANDING, "");
  }
  const rect = (target ?? (settles ? home : undefined))?.getBoundingClientRect() ?? origin;
  caption.set(null);
  lifted.set({ ...current, landing: { rect, settles } });
};

const animate = (
  element: Element,
  keyframes: Keyframe[] | PropertyIndexedKeyframes,
  options: KeyframeAnimationOptions,
) =>
  element.animate(keyframes, {
    ...options,
    fill: "forwards",
    ...(isStill() ? { duration: 0 } : undefined),
  });

const usePlacement = (ref: RefObject<HTMLElement | null>, place: (at: Point, size: DOMRect) => Point) =>
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const size = element.getBoundingClientRect();
    const update = () => {
      const { x, y } = place(pointer.get(), size);
      element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };
    update();
    return pointer.subscribe(update);
  });

const useMounted = (element: HTMLElement) => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => ref.current?.replaceChildren(element), [element]);
  return ref;
};

const useTilt = (ref: RefObject<HTMLElement | null>, held: boolean) =>
  useEffect(() => {
    const card = ref.current;
    if (!card || !held || isStill()) return;
    let tilt = 0;
    let last = { x: pointer.get().x, at: performance.now() };
    let frame = requestAnimationFrame(function tick(now) {
      frame = requestAnimationFrame(tick);
      const { x } = pointer.get();
      const speed = (x - last.x) / Math.max(now - last.at, 1);
      last = { x, at: now };
      const target = Math.min(1, Math.max(-1, speed / FULL_TILT_SPEED)) * MAX_TILT;
      tilt += (target - tilt) * TILT_SMOOTHING;
      card.style.rotate = `${tilt}deg`;
    });
    return () => cancelAnimationFrame(frame);
  }, [ref, held]);

const heldScale = ({ width, height }: DOMRect) => Math.min(1, HELD_SIZE / Math.max(width, height));

interface FanCardProps {
  readonly replica: HTMLElement;
  readonly fan: Keyframe;
  readonly landing: boolean;
}

const FanCard = ({ replica, fan, landing }: FanCardProps) => {
  const ref = useMounted(replica);
  useEffect(() => {
    const card = ref.current;
    if (!card) return;
    const animation = landing
      ? animate(card, { opacity: 0 }, SETTLE)
      : animate(card, [{ translate: "0 0", rotate: "0deg" }, fan], LIFT);
    return () => animation.cancel();
  }, [ref, fan, landing]);
  return (
    <div
      ref={ref}
      className={cn("absolute inset-1 overflow-hidden rounded-md bg-surface shadow-lifted", FILL)}
    />
  );
};

const Card = ({ replica, stack, count, origin, grip, landing }: Lifted) => {
  const anchorRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const replicaRef = useMounted(replica);
  const held = heldScale(origin);
  usePlacement(anchorRef, (at) => at);
  useTilt(cardRef, !landing);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const animation = animate(card, [{ scale: "1" }, { scale: String(held) }], LIFT);
    return () => animation.cancel();
  }, [held]);

  useEffect(() => {
    const card = cardRef.current;
    const surface = replicaRef.current;
    if (!card || !surface || !landing) return;
    const { rect, settles } = landing;
    const at = pointer.get();
    const scale = settles ? 1 : held * LAND_SCALE;
    const x = rect.x + rect.width / 2 - at.x - scale * (origin.width / 2 - grip.x);
    const y = rect.y + rect.height / 2 - at.y - scale * (origin.height / 2 - grip.y);
    const landed = animate(
      card,
      {
        scale: String(scale),
        translate: `${x}px ${y}px`,
        rotate: "0deg",
        opacity: settles ? 1 : 0,
      },
      SETTLE,
    );
    const bared = settles ? animate(surface, BARE, SETTLE) : undefined;
    landed.onfinish = release;
    return () => {
      landed.cancel();
      bared?.cancel();
    };
  }, [landing, origin, grip, held, replicaRef]);

  return (
    <div ref={anchorRef} aria-hidden className={cn(OVERLAY, "size-px")}>
      <div
        ref={cardRef}
        className="absolute will-change-transform"
        style={{
          width: origin.width,
          height: origin.height,
          left: -grip.x,
          top: -grip.y,
          transformOrigin: `${grip.x}px ${grip.y}px`,
        }}
      >
        {stack
          .map((element, index) => (
            <FanCard key={index} replica={element} fan={FAN[index] ?? {}} landing={landing !== null} />
          ))
          .reverse()}
        <div
          ref={replicaRef}
          className={cn("relative size-full overflow-hidden rounded-lg bg-surface shadow-overlay", FILL)}
        />
      </div>
      {count > 1 && !landing ? (
        <span className={cn(COUNT, "absolute top-3 left-3")}>{formatNumber(count)}</span>
      ) : null}
    </div>
  );
};

const Chip = ({ replica, count, landing }: Lifted) => {
  const anchorRef = useRef<HTMLDivElement>(null);
  const chipRef = useRef<HTMLDivElement>(null);
  const replicaRef = useMounted(replica);
  usePlacement(anchorRef, ({ x, y }) => ({ x: x + CHIP_OFFSET, y: y + CHIP_OFFSET }));

  useEffect(() => {
    const chip = chipRef.current;
    if (!chip) return;
    const animation = animate(chip, [{ scale: String(CHIP_LIFT_SCALE) }, { scale: "1" }], LIFT);
    return () => animation.cancel();
  }, []);

  useEffect(() => {
    const chip = chipRef.current;
    if (!chip || !landing) return;
    const { rect, settles } = landing;
    const from = chip.getBoundingClientRect();
    const x = settles ? rect.x - CHIP_PADDING - from.x : rect.x + rect.width / 2 - from.x - from.width / 2;
    const y = rect.y + rect.height / 2 - from.y - from.height / 2;
    const landed = animate(
      chip,
      {
        translate: `${x}px ${y}px`,
        ...(settles ? BARE : { scale: String(LAND_SCALE), opacity: 0 }),
      },
      SETTLE,
    );
    landed.onfinish = release;
    return () => landed.cancel();
  }, [landing]);

  return (
    <div ref={anchorRef} aria-hidden className={OVERLAY}>
      <div
        ref={chipRef}
        className="flex max-w-72 items-center gap-2 rounded-lg bg-surface-overlay shadow-overlay"
        style={{ height: CHIP_HEIGHT, paddingInline: CHIP_PADDING }}
      >
        <div ref={replicaRef} className="flex min-w-0 items-center" />
        {count > 1 ? <span className={COUNT}>{formatNumber(count)}</span> : null}
      </div>
    </div>
  );
};

const clearanceOf = ({ shape, origin, grip }: Lifted) => {
  if (shape === "chip") return { above: 0, below: CHIP_OFFSET + CHIP_HEIGHT };
  const held = heldScale(origin);
  return { above: grip.y * held, below: (origin.height - grip.y) * held };
};

const Caption = ({ item, children }: { readonly item: Lifted; readonly children: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  const { above, below } = clearanceOf(item);
  usePlacement(ref, ({ x, y }, { width, height }) => {
    const top = y - above - LABEL_OFFSET - height;
    const right = window.innerWidth - width - VIEWPORT_MARGIN;
    return {
      x: Math.max(VIEWPORT_MARGIN, Math.min(x - width / 2, right)),
      y: top >= VIEWPORT_MARGIN ? top : y + below + LABEL_OFFSET,
    };
  });
  return (
    <div
      ref={ref}
      role="status"
      className={cn(
        OVERLAY,
        "flex h-7 max-w-80 items-center gap-1.5 rounded-full bg-surface-overlay px-2.5 whitespace-nowrap shadow-overlay",
      )}
    >
      {children}
    </div>
  );
};

export const DragOverlay = () => {
  const item = useStore(lifted);
  const content = useStore(caption);
  useEffect(() => release, []);
  if (!item) return null;
  const Shape = item.shape === "card" ? Card : Chip;
  return createPortal(
    <>
      <Shape key={item.id} {...item} />
      {content ? <Caption item={item}>{content}</Caption> : null}
    </>,
    document.body,
  );
};
