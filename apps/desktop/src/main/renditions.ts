import { isPageFile, mediaTypeOf } from "@starlight/contracts";
import type { CustomScheme } from "electron";
import { fitRenditionSize, RENDITION_SCHEME } from "#shared/renditions.ts";
import { appData } from "./app-data.ts";
import { type LocalFile, serveLocalFiles } from "./local-files.ts";
import { locateFile } from "./locate-file.ts";
import { createRenditionCache } from "./rendition-cache.ts";
import type { ReadStill } from "./stills.ts";

const JPEG_QUALITY = 85;
const CACHE_LIMIT_BYTES = 2 * 1000 ** 3;
const OPAQUE_TYPES = new Set(["image/jpeg", "image/heic", "image/heif", "application/pdf"]);

export const renditionScheme: CustomScheme = {
  scheme: RENDITION_SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
};

export const renditionTypeOf = (absolute: string) => {
  const type = mediaTypeOf(absolute) ?? "";
  return OPAQUE_TYPES.has(type) ||
    type.startsWith("video/") ||
    type.startsWith("audio/") ||
    isPageFile(absolute)
    ? "image/jpeg"
    : "image/png";
};

const render = async (readStill: ReadStill, absolute: string, pixels: number) => {
  const image = await readStill(absolute, pixels);
  if (!image) return null;
  return new Uint8Array(
    renditionTypeOf(absolute) === "image/jpeg" ? image.toJPEG(JPEG_QUALITY) : image.toPNG(),
  );
};

export const openRenditions = (readStill: ReadStill) => {
  const cache = createRenditionCache(appData().renditions, CACHE_LIMIT_BYTES);
  return {
    read: (file: LocalFile, pixels: number) => {
      const size = fitRenditionSize(pixels);
      return cache.resolve(JSON.stringify([file.fileId, file.version, size]), async () =>
        render(readStill, (await locateFile(file)).path, size),
      );
    },
    prune: cache.prune,
    clear: cache.clear,
  };
};

export type Renditions = ReturnType<typeof openRenditions>;

export const serveRenditions = (key: Buffer, renditions: Renditions) =>
  serveLocalFiles(RENDITION_SCHEME, key, async (file, request) => {
    const bytes = await renditions.read(file, Number(new URL(request.url).searchParams.get("size")));
    if (!bytes) return new Response(null, { status: 404 });
    return new Response(bytes, {
      headers: {
        "access-control-allow-origin": "*",
        "content-type": renditionTypeOf(file.path),
        "cache-control": "max-age=31536000, immutable",
      },
    });
  });
