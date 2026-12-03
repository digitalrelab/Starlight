import { mediaTypeOf } from "@starlight/contracts";

export const LARGEST_RELIABLE_SIZE = 1792;
const SIZES = [64, 256, 512, 1024, LARGEST_RELIABLE_SIZE] as const;

export const RENDITION_SCHEME = "starlight-rendition";

const RENDITION_ONLY_TYPES = new Set(["image/heic", "image/heif", "image/tiff"]);

export const needsRendition = (name: string) => RENDITION_ONLY_TYPES.has(mediaTypeOf(name) ?? "");

export const fitRenditionSize = (pixels: number) =>
  SIZES.find((size) => size >= pixels) ?? LARGEST_RELIABLE_SIZE;

export const renditionUrl = (token: string, pixels: number) =>
  `${RENDITION_SCHEME}://local/${token}?size=${fitRenditionSize(pixels)}`;
