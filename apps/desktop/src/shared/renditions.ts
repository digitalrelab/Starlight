const LARGEST_RELIABLE_SIZE = 1792;
const SIZES = [64, 256, 512, 1024, LARGEST_RELIABLE_SIZE] as const;

export const RENDITION_SCHEME = "starlight-rendition";

export const fitRenditionSize = (pixels: number) =>
  SIZES.find((size) => size >= pixels) ?? LARGEST_RELIABLE_SIZE;

export const renditionUrl = (token: string, pixels: number) =>
  `${RENDITION_SCHEME}://local/${token}?size=${fitRenditionSize(pixels)}`;
