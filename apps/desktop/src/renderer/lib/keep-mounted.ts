import { defaultRangeExtractor, type Range } from "@tanstack/react-virtual";

export const keepMounted =
  (...indexes: ReadonlyArray<number>) =>
  (range: Range) => {
    const shown = defaultRangeExtractor(range);
    const kept = indexes.filter((index) => index >= 0 && !shown.includes(index));
    return kept.length === 0 ? shown : [...new Set([...shown, ...kept])].toSorted((a, b) => a - b);
  };
