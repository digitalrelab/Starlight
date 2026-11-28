const LARGEST_SIZE = 2048;
const SIZES = [64, 256, 512, 1024, LARGEST_SIZE] as const;

export const RENDITION_SCHEME = "starlight-rendition";

export const fitRenditionSize = (pixels: number) => SIZES.find((size) => size >= pixels) ?? LARGEST_SIZE;

export const renditionUrl = (token: string, pixels: number) =>
  `${RENDITION_SCHEME}://local/${token}?size=${fitRenditionSize(pixels)}`;
