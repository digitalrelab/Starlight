export interface Size {
  readonly width: number;
  readonly height: number;
}

export const FRAME: Size = { width: 208, height: 104 };
export const GAP = 4;

const MIN_SIDE = 32;
const MIN_VISIBLE = 0.65;

export const fitToFrame = ({ width, height }: Size): Size => {
  const scale = Math.min(1, FRAME.width / width, FRAME.height / height);
  return { width: Math.max(MIN_SIDE, width * scale), height: Math.max(MIN_SIDE, height * scale) };
};

export const canCrop = (image: Size, cell: Size) => {
  const scale = Math.max(cell.width / image.width, cell.height / image.height);
  const visible = (cell.width * cell.height) / (image.width * image.height * scale ** 2);
  return scale <= 1 && visible >= MIN_VISIBLE;
};

const share = (length: number, count: number) => (length - GAP * (count - 1)) / count;

export const mosaicOf = <Image>(images: ReadonlyArray<Image>) => {
  const half = Math.floor(images.length / 2);
  const groups = images.length < 3 ? [images] : [images.slice(0, half), images.slice(half)];
  const inColumns = images.length === 3;
  let start = 0;
  return {
    inColumns,
    groups: groups.map((group) => {
      const [across, down] = inColumns ? [groups.length, group.length] : [group.length, groups.length];
      const cell: Size = { width: share(FRAME.width, across), height: share(FRAME.height, down) };
      const placed = { start, images: group, cell };
      start += group.length;
      return placed;
    }),
  };
};
