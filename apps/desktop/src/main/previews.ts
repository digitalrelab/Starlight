import { mediaTypeOf } from "@starlight/contracts";
import { type CustomScheme, nativeImage, screen } from "electron";
import { fitPreviewSize, PREVIEW_SCHEME } from "#shared/previews.ts";
import { appData } from "./app-data.ts";
import { readCover } from "./covers.ts";
import { serveLocalFiles } from "./local-files.ts";
import { createPreviewCache, type PreviewCache } from "./preview-cache.ts";

const JPEG_QUALITY = 85;
const CACHE_LIMIT_BYTES = 2 * 1000 ** 3;
const OPAQUE_TYPES = new Set(["image/jpeg", "image/heic", "image/heif"]);

export const previewScheme: CustomScheme = {
  scheme: PREVIEW_SCHEME,
  privileges: { standard: true, secure: true },
};

const typeOf = (absolute: string) => mediaTypeOf(absolute) ?? "";

const isAudio = (absolute: string) => typeOf(absolute).startsWith("audio/");

const isOpaque = (absolute: string) => {
  const type = typeOf(absolute);
  return OPAQUE_TYPES.has(type) || type.startsWith("video/") || type.startsWith("audio/");
};

const thumbnail = (absolute: string, pixels: number) => {
  const points = Math.ceil(pixels / screen.getPrimaryDisplay().scaleFactor);
  return nativeImage.createThumbnailFromPath(absolute, { width: points, height: points });
};

const render = async (absolute: string, pixels: number) => {
  const image = await (isAudio(absolute) ? readCover(absolute, pixels) : thumbnail(absolute, pixels));
  if (!image || image.isEmpty()) return null;
  return new Uint8Array(isOpaque(absolute) ? image.toJPEG(JPEG_QUALITY) : image.toPNG());
};

export const openPreviewCache = () => {
  const cache = createPreviewCache(appData().previews, CACHE_LIMIT_BYTES);
  void cache.prune();
  return cache;
};

export const servePreviews = (key: Buffer, cache: PreviewCache) =>
  serveLocalFiles(PREVIEW_SCHEME, key, async ({ path, fileId, version }, request) => {
    const size = fitPreviewSize(Number(new URL(request.url).searchParams.get("size")));
    const bytes = await cache.resolve(JSON.stringify([fileId, version, size]), () => render(path, size));
    if (!bytes) return new Response(null, { status: 404 });
    return new Response(bytes, {
      headers: {
        "content-type": isOpaque(path) ? "image/jpeg" : "image/png",
        "cache-control": "max-age=31536000, immutable",
      },
    });
  });
