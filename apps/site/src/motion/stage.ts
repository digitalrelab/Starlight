import { isPlaying, onPlaybackChange } from "#motion/playback.ts";

const MAX_PIXELS = 4_000_000;
const MAX_FRAME_SECONDS = 0.05;
const POINTER_EASE = 6;
const STILL_TIME = 4;

export interface Frame {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly time: number;
  readonly pointer: { readonly x: number; readonly y: number; readonly strength: number };
}

interface Stage {
  readonly maxPixels?: number;
  readonly draw: (frame: Frame) => void;
  readonly onPress?: (x: number, y: number, time: number) => void;
}

export const runStage = (canvas: HTMLCanvasElement, { maxPixels = MAX_PIXELS, draw, onPress }: Stage) => {
  const pointer = { x: 0, y: 0, strength: 0 };
  const target = { x: 0, y: 0, strength: 0 };
  let visible = false;
  let request = 0;
  let previous = 0;
  let time = isPlaying() ? 0 : STILL_TIME;

  const paint = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (width === 0 || height === 0) return;
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(maxPixels / (width * height)));
    const [pixelWidth, pixelHeight] = [Math.round(width * scale), Math.round(height * scale)];
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    draw({ width, height, scale, time, pointer });
    canvas.dataset["ready"] = "";
  };

  const step = (now: number) => {
    const seconds = Math.min((now - previous) / 1000, MAX_FRAME_SECONDS);
    const ease = 1 - Math.exp(-seconds * POINTER_EASE);
    previous = now;
    time += seconds;
    pointer.x += (target.x - pointer.x) * ease;
    pointer.y += (target.y - pointer.y) * ease;
    pointer.strength += (target.strength - pointer.strength) * ease;
    paint();
    request = requestAnimationFrame(step);
  };

  const update = () => {
    cancelAnimationFrame(request);
    if (!visible) return;
    if (isPlaying()) {
      previous = performance.now();
      request = requestAnimationFrame(step);
    } else {
      request = requestAnimationFrame(paint);
    }
  };

  const follow = ({ clientX, clientY }: PointerEvent) => {
    const { left, top } = canvas.getBoundingClientRect();
    target.x = clientX - left;
    target.y = clientY - top;
    if (pointer.strength < 0.01 || !isPlaying()) Object.assign(pointer, { x: target.x, y: target.y });
    target.strength = 1;
    if (!isPlaying()) {
      pointer.strength = 1;
      update();
    }
  };

  const area = canvas.parentElement ?? canvas;
  area.addEventListener("pointermove", follow);
  area.addEventListener("pointerleave", () => {
    target.strength = 0;
  });
  area.addEventListener("pointerdown", (event) => {
    follow(event);
    onPress?.(target.x, target.y, time);
  });

  onPlaybackChange(update);
  new ResizeObserver(update).observe(canvas);
  new IntersectionObserver((entries) => {
    visible = entries.at(-1)?.isIntersecting ?? false;
    update();
  }).observe(canvas);

  return update;
};
