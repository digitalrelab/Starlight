import { mediaTypeOf, type PixelSample } from "@starlight/contracts";
import { nativeImage, screen } from "electron";

const JPEG_QUALITY = 85;
const OPAQUE_TYPES = new Set(["image/jpeg", "image/heic", "image/heif"]);

const SAMPLE_EDGE = 100;
const OPAQUE = 255;

const toRgba = (bgra: Buffer) => {
  const rgba = new Uint8Array(bgra.length);
  for (let offset = 0; offset < bgra.length; offset += 4) {
    const alpha = bgra[offset + 3] ?? 0;
    const scale = alpha === 0 ? 0 : OPAQUE / alpha;
    rgba[offset] = Math.min(OPAQUE, Math.round((bgra[offset + 2] ?? 0) * scale));
    rgba[offset + 1] = Math.min(OPAQUE, Math.round((bgra[offset + 1] ?? 0) * scale));
    rgba[offset + 2] = Math.min(OPAQUE, Math.round((bgra[offset] ?? 0) * scale));
    rgba[offset + 3] = alpha;
  }
  return rgba;
};

export const samplePixels = async (path: string): Promise<PixelSample | null> => {
  const points = Math.ceil(SAMPLE_EDGE / screen.getPrimaryDisplay().scaleFactor);
  const thumbnail = await nativeImage.createThumbnailFromPath(path, { width: points, height: points });
  if (thumbnail.isEmpty()) return null;
  const pixels = nativeImage.createFromBuffer(thumbnail.toPNG());
  const natural = pixels.getSize();
  const fit = Math.min(1, SAMPLE_EDGE / Math.max(natural.width, natural.height));
  const image = pixels.resize({
    width: Math.max(1, Math.round(natural.width * fit)),
    height: Math.max(1, Math.round(natural.height * fit)),
    quality: "good",
  });
  const { width, height } = image.getSize();
  return { width, height, rgba: toRgba(image.toBitmap()) };
};

export const thumbnailTypeOf = (path: string) => {
  const type = mediaTypeOf(path) ?? "";
  return OPAQUE_TYPES.has(type) || type.startsWith("video/") ? "image/jpeg" : "image/png";
};

export const renderThumbnail = async (path: string, pixels: number) => {
  const points = Math.ceil(pixels / screen.getPrimaryDisplay().scaleFactor);
  const image = await nativeImage.createThumbnailFromPath(path, { width: points, height: points });
  if (image.isEmpty()) return null;
  return new Uint8Array(thumbnailTypeOf(path) === "image/jpeg" ? image.toJPEG(JPEG_QUALITY) : image.toPNG());
};
