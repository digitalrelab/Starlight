import { defaultRangeExtractor, type Range } from "@tanstack/react-virtual";

export const rangeWith = (range: Range, kept: number) => {
  const shown = defaultRangeExtractor(range);
  return kept < 0 || shown.includes(kept) ? shown : [...shown, kept].toSorted((a, b) => a - b);
};
