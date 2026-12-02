import { runStage } from "#motion/stage.ts";
import { colorAt, SPECTRUM } from "#color.ts";

const LINES = 52;
const RIPPLE_SECONDS = 4;
const MAX_RIPPLES = 4;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19];
const COLORS = Array.from({ length: LINES }, (_, line) => colorAt(SPECTRUM, line / (LINES - 1)));

let audio: AudioContext | undefined;

const playNote = (height: number) => {
  audio ??= new AudioContext();
  void audio.resume();
  const step = SCALE[Math.min(Math.floor((1 - height) * SCALE.length), SCALE.length - 1)] ?? 0;
  const now = audio.currentTime;
  for (const [harmonic, volume] of [
    [1, 0.2],
    [2.01, 0.05],
  ] as const) {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = 196 * harmonic * 2 ** (step / 12);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + 1.9);
  }
};

export const mount = (canvas: HTMLCanvasElement) => {
  const context = canvas.getContext("2d");
  if (!context) return;
  let ripples: Array<{ readonly x: number; readonly y: number; readonly time: number }> = [];

  runStage(canvas, {
    draw: ({ width, height, scale, time, pointer }) => {
      const drift = 1 - pointer.strength;
      const touchX = (pointer.x / width) * pointer.strength + (0.5 + 0.28 * Math.sin(time * 0.5)) * drift;
      const touchY = (pointer.y / height) * pointer.strength + (0.55 + 0.12 * Math.cos(time * 0.7)) * drift;
      const stride = Math.max(7, width / 220);
      ripples = ripples.filter((ripple) => time - ripple.time < RIPPLE_SECONDS);

      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.globalCompositeOperation = "source-over";
      context.fillStyle = "#090820";
      context.fillRect(0, 0, width, height);
      context.globalCompositeOperation = "lighter";
      context.lineWidth = Math.max(1.5, height / 420);

      for (const [line, color] of COLORS.entries()) {
        const depth = line / (LINES - 1);
        const base = height * (0.2 + 0.7 * depth);
        context.strokeStyle = color;
        context.beginPath();
        for (let x = -stride; x <= width + stride; x += stride) {
          const across = x / width;
          const swell = Math.sin(across * 6 + time * 0.8 + depth * 5) * height * 0.055;
          const chop = Math.sin(across * 14 - time * 0.55 + depth * 9) * height * 0.022;
          const reach = Math.exp(-((across - touchX) ** 2) / 0.022 - (depth - touchY) ** 2 / 0.12);
          let y = base + swell + chop - reach * height * 0.22 * Math.cos((depth - touchY) * 7);
          for (const ripple of ripples) {
            const age = time - ripple.time;
            const front = Math.hypot(x - ripple.x, (base - ripple.y) * 1.3) - age * width * 0.28;
            y +=
              Math.exp((-front * front) / (width * 2.4)) *
              height *
              0.1 *
              Math.exp(-age) *
              Math.cos(front * 0.09);
          }
          context.lineTo(x, y);
        }
        context.stroke();
      }
    },
    onPress: (x, y, time) => {
      ripples = [...ripples, { x, y, time }].slice(-MAX_RIPPLES);
      playNote(y / canvas.clientHeight);
    },
  });
};
