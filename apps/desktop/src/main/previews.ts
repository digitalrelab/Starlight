import type { CustomScheme } from "electron";
import { fitPreviewSize, PREVIEW_SCHEME } from "#shared/previews.ts";
import { appData } from "./app-data.ts";
import { renderThumbnail, thumbnailTypeOf } from "./imaging.ts";
import { serveLocalFiles } from "./local-files.ts";
import { createPreviewCache, type PreviewCache } from "./preview-cache.ts";

const CACHE_LIMIT_BYTES = 2 * 1000 ** 3;

export const previewScheme: CustomScheme = {
  scheme: PREVIEW_SCHEME,
  privileges: { standard: true, secure: true },
};

export const openPreviewCache = () => {
  const cache = createPreviewCache(appData().previews, CACHE_LIMIT_BYTES);
  void cache.prune();
  return cache;
};

export const servePreviews = (key: Buffer, cache: PreviewCache) =>
  serveLocalFiles(PREVIEW_SCHEME, key, async ({ path, fileId, version }, request) => {
    const size = fitPreviewSize(Number(new URL(request.url).searchParams.get("size")));
    const bytes = await cache.resolve(JSON.stringify([fileId, version, size]), () =>
      renderThumbnail(path, size),
    );
    if (!bytes) return new Response(null, { status: 404 });
    return new Response(bytes, {
      headers: {
        "content-type": thumbnailTypeOf(path),
        "cache-control": "max-age=31536000, immutable",
      },
    });
  });
