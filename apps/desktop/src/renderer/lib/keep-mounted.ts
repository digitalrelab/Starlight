import { defaultRangeExtractor, type Range } from "@tanstack/react-virtual";

export const keepMounted =
  (...kept: ReadonlyArray<number>) =>
  (range: Range) =>
    [...new Set([...defaultRangeExtractor(range), ...kept.filter((index) => index >= 0)])].toSorted(
      (a, b) => a - b,
    );
