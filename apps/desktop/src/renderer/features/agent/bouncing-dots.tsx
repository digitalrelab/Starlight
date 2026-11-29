import { cn, isStill } from "@starlight/ui";
import { useEffect, useRef } from "react";

const GAP = 18;
const RADIUS = { rest: 1.5, peak: 2.6 };
const OPACITY = { rest: 0.18, peak: 0.78 };
const HOP = 6;
const SPEED = 2.5 / 1000;
const COLUMN_DELAY = 0.42;
const ROW_DELAY = 0.23;

interface Range {
  readonly rest: number;
  readonly peak: number;
}

const between = ({ rest, peak }: Range, lift: number) => rest + (peak - rest) * lift;

const liftOf = (column: number, row: number, now: number) =>
  Math.max(0, Math.sin(now * SPEED - column * COLUMN_DELAY - row * ROW_DELAY)) ** 2;

export const DOT_TILE = { maskSize: `${GAP}px ${GAP}px` };

export const BouncingDots = ({ className }: { readonly className?: string }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const style = getComputedStyle(canvas);
    const still = isStill();
    let frame = 0;

    const paint = (now: number) => {
      const scale = window.devicePixelRatio;
      const columns = Math.ceil(canvas.width / scale / GAP);
      const rows = Math.ceil(canvas.height / scale / GAP);
      context.resetTransform();
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.scale(scale, scale);
      context.fillStyle = style.color;
      for (let column = 0; column < columns; column++) {
        for (let row = 0; row < rows; row++) {
          const lift = still ? 0 : liftOf(column, row, now);
          context.globalAlpha = between(OPACITY, lift);
          context.beginPath();
          context.arc(
            (column + 0.5) * GAP,
            (row + 0.5) * GAP - lift * HOP,
            between(RADIUS, lift),
            0,
            Math.PI * 2,
          );
          context.fill();
        }
      }
    };

    const resizes = new ResizeObserver(([entry]) => {
      const size = entry?.devicePixelContentBoxSize[0];
      if (!size) return;
      canvas.width = size.inlineSize;
      canvas.height = size.blockSize;
      paint(performance.now());
    });
    resizes.observe(canvas, { box: "device-pixel-content-box" });

    const visibility = new IntersectionObserver((entries) => {
      cancelAnimationFrame(frame);
      if (still || !entries.at(-1)?.isIntersecting) return;
      frame = requestAnimationFrame(function step(now) {
        paint(now);
        frame = requestAnimationFrame(step);
      });
    });
    visibility.observe(canvas);

    return () => {
      resizes.disconnect();
      visibility.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={cn("bg-skeleton text-default", className)} />;
};
