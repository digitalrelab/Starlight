import { colorAt, HUES } from "#results/color.ts";
import { curve, HEIGHT, range, svg, WIDTH } from "#results/svg.ts";

const LINES = 46;
const STEP = 42;
const TOUCH = { x: 0.6, y: 0.5 };

const heightAt = (x: number, depth: number) => {
  const base = HEIGHT * (0.24 + 0.64 * depth);
  const swell = Math.sin(x * 6 + depth * 5 + 1.6) * HEIGHT * 0.055;
  const ripple = Math.sin(x * 14 + depth * 9 - 1.1) * HEIGHT * 0.022;
  const pull = Math.exp(-((x - TOUCH.x) ** 2) / 0.022 - (depth - TOUCH.y) ** 2 / 0.12);
  return base + swell + ripple - pull * HEIGHT * 0.2 * Math.cos((depth - TOUCH.y) * 7);
};

const line = (index: number) => {
  const depth = index / (LINES - 1);
  const points = range(Math.ceil(WIDTH / STEP) + 2).map((step) => {
    const x = (step - 0.5) * STEP;
    return [x, heightAt(x / WIDTH, depth)] as const;
  });
  return `<path d="${curve(points)}" stroke="${colorAt(HUES, depth)}"/>`;
};

export const album = () =>
  svg(
    `<path fill="#090820" d="M0 0h${WIDTH}v${HEIGHT}H0z"/><g fill="none" stroke-width="2.5" stroke-opacity=".85" style="mix-blend-mode:screen">${range(LINES).map(line).join("")}</g>`,
  );
