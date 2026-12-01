import { range, svg } from "#results/svg.ts";

const WIDTH = 700;
const HEIGHT = 640;
const SPACING = 15;
const ANGLE = (22 * Math.PI) / 180;
const LIGHT = -0.5;
const PAPER = "#ffe9dc";
const INK = "#ff5b45";

const darknessAt = (x: number, y: number) => {
  const radius = HEIGHT * 0.36;
  const across = (x - WIDTH / 2) / radius;
  const down = (y - HEIGHT * 0.4) / radius;
  const distance = across ** 2 + down ** 2;
  if (distance < 1) {
    const facing = across * LIGHT - down * 0.55 + Math.sqrt(1 - distance) * 0.75;
    return 1 - Math.max(0, facing / Math.hypot(LIGHT, 0.55, 0.75));
  }
  if (y < HEIGHT * 0.66) return 0.03 + (0.2 * y) / HEIGHT;
  return 0.36 + 0.34 * Math.sin((y / HEIGHT) * 75 + Math.sin((x / WIDTH) * 8) * 1.4);
};

const dots = () => {
  const reach = Math.ceil(Math.hypot(WIDTH, HEIGHT) / 2 / SPACING);
  const steps = range(reach * 2).map((step) => (step - reach) * SPACING);
  const bySize = new Map<number, string>();
  for (const along of steps) {
    for (const across of steps) {
      const x = Math.round(WIDTH / 2 + along * Math.cos(ANGLE) - across * Math.sin(ANGLE));
      const y = Math.round(HEIGHT / 2 + along * Math.sin(ANGLE) + across * Math.cos(ANGLE));
      if (x < -SPACING || y < -SPACING || x > WIDTH + SPACING || y > HEIGHT + SPACING) continue;
      const size = Math.round(SPACING * 1.4 * Math.sqrt(Math.min(Math.max(darknessAt(x, y), 0), 1)));
      if (size > 0) bySize.set(size, `${bySize.get(size) ?? ""}M${x} ${y}h0`);
    }
  }
  return Array.from(bySize, ([size, path]) => `<path stroke-width="${size}" d="${path}"/>`).join("");
};

export const poster = () =>
  svg(
    `<path fill="${PAPER}" d="M0 0h${WIDTH}v${HEIGHT}H0z"/><g stroke="${INK}" stroke-linecap="round">${dots()}</g><path fill="${INK}" d="M0 ${HEIGHT * 0.84}h${WIDTH}v${HEIGHT}H0z"/>`,
    WIDTH,
    HEIGHT,
  );
