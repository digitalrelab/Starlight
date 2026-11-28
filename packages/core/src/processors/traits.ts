import type { PixelSample, Property, PropertyKey } from "@starlight/contracts";
import { forEachPixel, isTransparent, OPAQUE_ALPHA } from "./pixels.ts";

const CHROMA_TOLERANCE = 6;
const COLORED_SHARE = 0.01;

const TRANSPARENT: PropertyKey = "pixels.transparent";

const trait = (key: PropertyKey): Property => ({ key, value: true });

export const hasTransparency = (traits: ReadonlyArray<Property>) =>
  traits.some(({ key }) => key === TRANSPARENT);

export const traitsOf = (sample: PixelSample): ReadonlyArray<Property> => {
  let opaque = 0;
  let colored = 0;
  forEachPixel(sample, (red, green, blue, alpha) => {
    if (alpha < OPAQUE_ALPHA) return;
    opaque++;
    if (Math.max(red, green, blue) - Math.min(red, green, blue) > CHROMA_TOLERANCE) colored++;
  });
  const monochrome = opaque > 0 && colored <= opaque * COLORED_SHARE;
  return [
    ...(isTransparent(sample) ? [trait(TRANSPARENT)] : []),
    ...(monochrome ? [trait("pixels.monochrome")] : []),
  ];
};
