import { mediaTypeOf } from "@starlight/contracts";
import { type CustomScheme, nativeImage, screen } from "electron";
import { fitPreviewSize, PREVIEW_SCHEME } from "#shared/previews.ts";
import { appData } from "./app-data.ts";
import { readCover } from "./covers.ts";
import { type LocalFile, serveLocalFiles } from "./local-files.ts";
import { createPreviewCache, type PreviewCache } from "./preview-cache.ts";

const JPEG_QUALITY = 85;
const CACHE_LIMIT_BYTES = 2 * 1000 ** 3;
const OPAQUE_TYPES = new Set(["image/jpeg", "image/heic", "image/heif"]);

export const previewScheme: CustomScheme = {
  scheme: PREVIEW_SCHEME,
  privileges: { standard: true, secure: true },
};

const isAudio = (absolute: string) => mediaTypeOf(absolute)?.startsWith("audio/") ?? false;

export const previewTypeOf = (absolute: string) => {
  const type = mediaTypeOf(absolute) ?? "";
  return OPAQUE_TYPES.has(type) || type.startsWith("video/") || isAudio(absolute)
    ? "image/jpeg"
    : "image/png";
};

const thumbnail = (absolute: string, pixels: number) => {
  const points = Math.ceil(pixels / screen.getPrimaryDisplay().scaleFactor);
  return nativeImage.createThumbnailFromPath(absolute, { width: points, height: points });
};

const render = async (absolute: string, pixels: number) => {
  const image = await (isAudio(absolute) ? readCover(absolute, pixels) : thumbnail(absolute, pixels));
  if (!image || image.isEmpty()) return null;
  return new Uint8Array(
    previewTypeOf(absolute) === "image/jpeg" ? image.toJPEG(JPEG_QUALITY) : image.toPNG(),
  );
};

export const readPreview = (cache: PreviewCache, { path, fileId, version }: LocalFile, pixels: number) => {
  const size = fitPreviewSize(pixels);
  return cache.resolve(JSON.stringify([fileId, version, size]), () => render(path, size));
};

export const openPreviewCache = () => {
  const cache = createPreviewCache(appData().previews, CACHE_LIMIT_BYTES);
  void cache.prune();
  return cache;
};

export const servePreviews = (key: Buffer, cache: PreviewCache) =>
  serveLocalFiles(PREVIEW_SCHEME, key, async (file, request) => {
    const bytes = await readPreview(cache, file, Number(new URL(request.url).searchParams.get("size")));
    if (!bytes) return new Response(null, { status: 404 });
    return new Response(bytes, {
      headers: {
        "content-type": previewTypeOf(file.path),
        "cache-control": "max-age=31536000, immutable",
      },
    });
  });
