import { fileURLToPath, pathToFileURL } from "node:url";
import type { PageFormat } from "@starlight/contracts";
import { clipboard, ClipboardItem } from "electron";

type Paths = readonly [string, ...Array<string>];

type OsFormat = `electron application/osclipboard;format="${string}"`;

interface FileList {
  readonly type: OsFormat;
  readonly write: (paths: Paths) => Record<string, string>;
  readonly read: (text: string) => ReadonlyArray<string>;
}

const PDF_MIME_TYPE = "application/pdf";

const PDF_FORMATS: Partial<Record<NodeJS.Platform, ReadonlyArray<string>>> = {
  darwin: ["com.adobe.pdf"],
  win32: ["Portable Document Format", PDF_MIME_TYPE],
};

const XML_ESCAPES: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

const XML_UNESCAPES = Object.fromEntries(
  Object.entries(XML_ESCAPES).map(([char, escaped]) => [escaped, char]),
);

const PLIST_HEADER =
  '<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">';

const PLIST_STRING = /<string>([^<]*)<\/string>/g;

const osFormat = (format: string): OsFormat => `electron application/osclipboard;format="${format}"`;

const escapeXml = (text: string) => text.replace(/[&<>]/g, (char) => XML_ESCAPES[char] ?? char);

const unescapeXml = (text: string) =>
  text.replace(/&(?:amp|lt|gt);/g, (escaped) => XML_UNESCAPES[escaped] ?? escaped);

const plistOf = (paths: Paths) =>
  `${PLIST_HEADER}<plist version="1.0"><array>${paths.map((path) => `<string>${escapeXml(path)}</string>`).join("")}</array></plist>`;

const PATH_LIST_TYPE = osFormat("NSFilenamesPboardType");

const URI_LIST_TYPE = osFormat("text/uri-list");

const FILE_LISTS: Partial<Record<NodeJS.Platform, FileList>> = {
  darwin: {
    type: PATH_LIST_TYPE,
    write: (paths) => ({
      [PATH_LIST_TYPE]: plistOf(paths),
      [osFormat("public.file-url")]: pathToFileURL(paths[0]).href,
    }),
    read: (text) => Array.from(text.matchAll(PLIST_STRING), ([, path = ""]) => unescapeXml(path)),
  },
};

const URI_LIST: FileList = {
  type: URI_LIST_TYPE,
  write: (paths) => ({ [URI_LIST_TYPE]: paths.map((path) => pathToFileURL(path).href).join("\r\n") }),
  read: (text) =>
    text
      .split(/\r?\n/)
      .filter((line) => line.startsWith("file:"))
      .map((line) => fileURLToPath(line)),
};

const FILE_LIST = FILE_LISTS[process.platform] ?? URI_LIST;

const PNG_TYPE = "image/png";

const IMAGE_FORMATS: Partial<Record<NodeJS.Platform, Readonly<Record<string, string>>>> = {
  darwin: {
    "image/avif": "public.avif",
    "image/bmp": "com.microsoft.bmp",
    "image/gif": "com.compuserve.gif",
    "image/heic": "public.heic",
    "image/heif": "public.heif",
    "image/jpeg": "public.jpeg",
    "image/png": "public.png",
    "image/svg+xml": "public.svg-image",
    "image/webp": "org.webmproject.webp",
  },
};

const CLIPBOARD_TYPES: Record<PageFormat, ReadonlyArray<string>> = {
  png: [PNG_TYPE],
  pdf: (PDF_FORMATS[process.platform] ?? [PDF_MIME_TYPE]).map(osFormat),
};

export const writeClipboard = (format: PageFormat, content: Uint8Array<ArrayBuffer>) => {
  const blob = new Blob([content]);
  return clipboard.write([
    new ClipboardItem(Object.fromEntries(CLIPBOARD_TYPES[format].map((type) => [type, blob]))),
  ]);
};

export const writeClipboardImage = async (original: Blob, renderPng: () => Promise<Blob>) => {
  const format = IMAGE_FORMATS[process.platform]?.[original.type];
  const png = original.type === PNG_TYPE ? original : await renderPng();
  await clipboard.write([
    new ClipboardItem({ ...(format ? { [osFormat(format)]: original } : {}), [PNG_TYPE]: png }),
  ]);
};

export const writeClipboardFiles = (paths: Paths) =>
  clipboard.write([new ClipboardItem(FILE_LIST.write(paths))]);

export const readClipboardFiles = async () => {
  const [item] = await clipboard.read();
  const text = await item?.getType(FILE_LIST.type).then(
    (blob) => blob.text(),
    () => "",
  );
  return text ? FILE_LIST.read(text) : [];
};
