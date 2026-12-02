import { readFile } from "node:fs/promises";
import type { CustomScheme, Protocol } from "electron";
import { PAGE_SANDBOX, PAGE_SCHEME } from "#shared/pages.ts";
import { serveLocalFiles } from "./local-files.ts";
import { locateFile } from "./locate-file.ts";
import { FRAME_HEAD } from "./page-document.ts";

const HEADERS = {
  "content-type": "text/html; charset=utf-8",
  "content-security-policy": [
    "default-src 'none'",
    "script-src 'unsafe-inline'",
    "style-src 'unsafe-inline'",
    "img-src data: blob:",
    "media-src data: blob:",
    "font-src data:",
    "base-uri 'none'",
    "form-action 'none'",
    `sandbox ${PAGE_SANDBOX}`,
  ].join("; "),
};

export const pageScheme: CustomScheme = {
  scheme: PAGE_SCHEME,
  privileges: { standard: true, secure: true },
};

export const servePages = (key: Buffer, protocol?: Protocol) =>
  serveLocalFiles(
    PAGE_SCHEME,
    key,
    async (file) => {
      const { path } = await locateFile(file);
      return new Response(Buffer.concat([FRAME_HEAD, await readFile(path)]), { headers: HEADERS });
    },
    protocol,
  );
