import { mediaTypeOf } from "@starlight/contracts";
import type { CustomScheme } from "electron";
import { fitRenditionSize, RENDITION_SCHEME } from "#shared/renditions.ts";
import { appData } from "./app-data.ts";
import { type LocalFile, serveLocalFiles } from "./local-files.ts";
import { locateFile } from "./locate-file.ts";
import { createRenditionCache, type RenditionCache } from "./rendition-cache.ts";
import { readStill } from "./stills.ts";

const JPEG_QUALITY = 85;
const CACHE_LIMIT_BYTES = 2 * 1000 ** 3;
const OPAQUE_TYPES = new Set(["image/jpeg", "image/heic", "image/heif", "application/pdf"]);

export const renditionScheme: CustomScheme = {
  scheme: RENDITION_SCHEME,
  privileges: { standard: true, secure: true },
};

export const renditionTypeOf = (absolute: string) => {
  const type = mediaTypeOf(absolute) ?? "";
  return OPAQUE_TYPES.has(type) || type.startsWith("video/") || type.startsWith("audio/")
    ? "image/jpeg"
    : "image/png";
};

const render = async (absolute: string, pixels: number) => {
  const image = await readStill(absolute, pixels);
  if (!image) return null;
  return new Uint8Array(
    renditionTypeOf(absolute) === "image/jpeg" ? image.toJPEG(JPEG_QUALITY) : image.toPNG(),
  );
};

export const readRendition = (cache: RenditionCache, file: LocalFile, pixels: number) => {
  const size = fitRenditionSize(pixels);
  return cache.resolve(JSON.stringify([file.fileId, file.version, size]), async () =>
    render((await locateFile(file)).path, size),
  );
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
