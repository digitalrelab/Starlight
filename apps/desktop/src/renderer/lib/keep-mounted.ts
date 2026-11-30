import { defaultRangeExtractor, type Range } from "@tanstack/react-virtual";

export const keepMounted = (index: number) => (range: Range) => {
  const shown = defaultRangeExtractor(range);
  return index < 0 || shown.includes(index) ? shown : [...shown, index].toSorted((a, b) => a - b);
};
