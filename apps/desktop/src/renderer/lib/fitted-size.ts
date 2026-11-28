interface Dimensions {
  readonly width: number;
  readonly height: number;
}

export const fittedSize = ({ width, height }: Dimensions, maxHeight: number) => ({
  aspectRatio: `${width} / ${height}`,
  width: `min(100%, ${(maxHeight * width) / height}px)`,
});
