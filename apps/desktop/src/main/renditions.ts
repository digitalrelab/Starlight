import { mediaTypeOf } from "@starlight/contracts";
import { type CustomScheme, nativeImage, screen } from "electron";
import { fitRenditionSize, RENDITION_SCHEME } from "#shared/renditions.ts";
import { appData } from "./app-data.ts";
import { readCover } from "./covers.ts";
import { type LocalFile, serveLocalFiles } from "./local-files.ts";
import { createRenditionCache, type RenditionCache } from "./rendition-cache.ts";

const JPEG_QUALITY = 85;
const CACHE_LIMIT_BYTES = 2 * 1000 ** 3;
const OPAQUE_TYPES = new Set(["image/jpeg", "image/heic", "image/heif"]);

export const renditionScheme: CustomScheme = {
  scheme: RENDITION_SCHEME,
  privileges: { standard: true, secure: true },
};

const isAudio = (absolute: string) => mediaTypeOf(absolute)?.startsWith("audio/") ?? false;

export const renditionTypeOf = (absolute: string) => {
  const type = mediaTypeOf(absolute) ?? "";
  return OPAQUE_TYPES.has(type) || type.startsWith("video/") || type.startsWith("audio/")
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
    renditionTypeOf(absolute) === "image/jpeg" ? image.toJPEG(JPEG_QUALITY) : image.toPNG(),
  );
};

export const readRendition = (
  cache: RenditionCache,
  { path, fileId, version }: LocalFile,
  pixels: number,
) => {
  const size = fitRenditionSize(pixels);
  return cache.resolve(JSON.stringify([fileId, version, size]), () => render(path, size));
};

export const openRenditionCache = () => {
  const cache = createRenditionCache(appData().renditions, CACHE_LIMIT_BYTES);
  void cache.prune();
  return cache;
};

export const serveRenditions = (key: Buffer, cache: RenditionCache) =>
  serveLocalFiles(RENDITION_SCHEME, key, async (file, request) => {
    const bytes = await readRendition(cache, file, Number(new URL(request.url).searchParams.get("size")));
    if (!bytes) return new Response(null, { status: 404 });
    return new Response(bytes, {
      headers: {
        "content-type": renditionTypeOf(file.path),
        "cache-control": "max-age=31536000, immutable",
      },
    });
  });
