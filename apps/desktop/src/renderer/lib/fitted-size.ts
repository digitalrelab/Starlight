import type { Dimensions } from "@starlight/client";

export const fittedSize = ({ width, height }: Dimensions, maxHeight: number) => ({
  aspectRatio: `${width} / ${height}`,
  width: `min(100%, ${(maxHeight * width) / height}px)`,
});
