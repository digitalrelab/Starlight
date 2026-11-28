export const HEX_COLOR = /^#[0-9a-f]{6}$/i;
export const NEUTRAL_CHROMA = 0.04;
export const LIGHTNESS_WEIGHT = 0.5;

export interface Oklab {
  readonly l: number;
  readonly a: number;
  readonly b: number;
}

const linear = (channel: number) => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

export const oklabOf = (hex: string): Oklab => {
  const rgb = Number.parseInt(hex.slice(1), 16);
  const r = linear((rgb >> 16) & 0xff);
  const g = linear((rgb >> 8) & 0xff);
  const b = linear(rgb & 0xff);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
};

export const isNeutral = ({ a, b }: Oklab) => Math.hypot(a, b) < NEUTRAL_CHROMA;

export const perceivedDistance = (left: Oklab, right: Oklab) =>
  Math.hypot((left.l - right.l) * LIGHTNESS_WEIGHT, left.a - right.a, left.b - right.b);
