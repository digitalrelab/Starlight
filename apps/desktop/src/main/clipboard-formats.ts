import { pathToFileURL } from "node:url";
import type { PageFormat } from "@starlight/contracts";
import { clipboard, ClipboardItem } from "electron";

type Paths = readonly [string, ...Array<string>];

const PDF_MIME_TYPE = "application/pdf";

const PDF_FORMATS: Partial<Record<NodeJS.Platform, ReadonlyArray<string>>> = {
  darwin: ["com.adobe.pdf"],
  win32: ["Portable Document Format", PDF_MIME_TYPE],
};

const XML_ESCAPES: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

const osFormat = (format: string) => `electron application/osclipboard;format="${format}"`;

const escapeXml = (text: string) => text.replace(/[&<>]/g, (char) => XML_ESCAPES[char] ?? char);

const PLIST_HEADER =
  '<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">';

const pathList = (paths: Paths) =>
  `${PLIST_HEADER}<plist version="1.0"><array>${paths.map((path) => `<string>${escapeXml(path)}</string>`).join("")}</array></plist>`;

const FILE_FORMATS: Partial<Record<NodeJS.Platform, (paths: Paths) => Record<string, string>>> = {
  darwin: (paths) => ({
    [osFormat("NSFilenamesPboardType")]: pathList(paths),
    [osFormat("public.file-url")]: pathToFileURL(paths[0]).href,
  }),
};

const uriList = (paths: Paths) => ({
  [osFormat("text/uri-list")]: paths.map((path) => pathToFileURL(path).href).join("\r\n"),
});

const CLIPBOARD_TYPES: Record<PageFormat, ReadonlyArray<string>> = {
  png: ["image/png"],
  pdf: (PDF_FORMATS[process.platform] ?? [PDF_MIME_TYPE]).map(osFormat),
};

export const writeClipboard = (format: PageFormat, content: Uint8Array<ArrayBuffer>) => {
  const blob = new Blob([content]);
  return clipboard.write([
    new ClipboardItem(Object.fromEntries(CLIPBOARD_TYPES[format].map((type) => [type, blob]))),
  ]);
};

export const writeClipboardFiles = (paths: Paths) =>
  clipboard.write([new ClipboardItem((FILE_FORMATS[process.platform] ?? uriList)(paths))]);
