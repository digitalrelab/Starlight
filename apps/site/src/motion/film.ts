import { runStage } from "#motion/stage.ts";
import { colorAt } from "#color.ts";

const MAX_PIXELS = 2_000_000;
const STRIDE = 8;
const STARS = 160;
const TURN = Math.PI * 2;
const SKY_TOP = ["#080a26", "#3a2676", "#d9587a", "#3f86d8"];
const SKY_BOTTOM = ["#2a2766", "#ea6a7d", "#ffce86", "#d9f0ff"];
const MOUNTAINS = [
  ["#4b4793", "#a5527f", "#e08a78", "#7fb0d8"],
  ["#363278", "#7c3d76", "#b65f6c", "#4f86b8"],
  ["#24215c", "#532a62", "#7d3f5e", "#2d5f93"],
  ["#121139", "#2c173f", "#45223f", "#163a63"],
];

export const mount = (canvas: HTMLCanvasElement) => {
  const context = canvas.getContext("2d");
  if (!context) return;

  runStage(canvas, {
    maxPixels: MAX_PIXELS,
    draw: ({ width, height, scale, time, pointer }) => {
      const drifting = 0.42 + 0.34 * Math.sin(time * 0.3);
      const day = (pointer.x / width) * pointer.strength + drifting * (1 - pointer.strength);
      const sunX = width * (0.12 + 0.76 * day);
      const sunY = height * (0.84 - 0.6 * day);

      context.setTransform(scale, 0, 0, scale, 0, 0);
      const sky = context.createLinearGradient(0, 0, 0, height * 0.85);
      sky.addColorStop(0, colorAt(SKY_TOP, day));
      sky.addColorStop(1, colorAt(SKY_BOTTOM, day));
      context.fillStyle = sky;
      context.fillRect(0, 0, width, height);

      context.fillStyle = `rgb(255 255 255 / ${Math.max(0, 0.9 - day * 2)})`;
      context.beginPath();
      for (let star = 0; star < STARS; star += 1) {
        const x = (star * 137.5) % width;
        const y = (star * 61.8) % (height * 0.6);
        const radius = 0.6 + (star % 3) * 0.5;
        context.moveTo(x + radius, y);
        context.arc(x, y, radius, 0, TURN);
      }
      context.fill();

      const glow = context.createRadialGradient(sunX, sunY, 0, sunX, sunY, height * 0.8);
      glow.addColorStop(0, "rgb(255 240 200 / 0.85)");
      glow.addColorStop(0.18, "rgb(255 214 150 / 0.4)");
      glow.addColorStop(1, "rgb(255 190 130 / 0)");
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);
      context.fillStyle = "#fff6dc";
      context.beginPath();
      context.arc(sunX, sunY, height * 0.075, 0, TURN);
      context.fill();

      for (const [layer, colors] of MOUNTAINS.entries()) {
        const shift = (day - 0.5) * (layer + 1) * height * 0.12 + time * (layer + 1) * 1.5;
        context.fillStyle = colorAt(colors, day);
        context.beginPath();
        context.moveTo(0, height);
        for (let x = 0; x <= width + STRIDE; x += STRIDE) {
          const along = (x + shift) / height;
          const ridge =
            Math.sin(along * 2.6 + layer * 2) +
            0.5 * Math.sin(along * 6.1 + layer * 4) +
            0.2 * Math.sin(along * 14 + layer);
          context.lineTo(x, height * (0.6 + layer * 0.1 - (0.075 - layer * 0.008) * ridge));
        }
        context.lineTo(width, height);
        context.fill();
      }
    },
  });
};
