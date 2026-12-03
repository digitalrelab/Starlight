import { Schema } from "effect";

export const FileKind = Schema.Literals([
  "image",
  "video",
  "audio",
  "pdf",
  "document",
  "markdown",
  "spreadsheet",
  "presentation",
  "design",
  "archive",
  "font",
  "3d",
  "other",
]);
export type FileKind = typeof FileKind.Type;

export const ItemKind = Schema.Literals(["folder", ...FileKind.literals]);
export type ItemKind = typeof ItemKind.Type;

export const MAX_TEXT_BYTES = 16 * 1024 ** 2;

const KIND_EXTENSIONS: Readonly<Record<FileKind, ReadonlyArray<string>>> = {
  image: [
    "jpg",
    "jpeg",
    "png",
    "gif",
    "webp",
    "avif",
    "heic",
    "heif",
    "tif",
    "tiff",
    "bmp",
    "svg",
    "ico",
    "cr2",
    "cr3",
    "nef",
    "arw",
    "dng",
    "raf",
    "orf",
    "rw2",
  ],
  video: ["mp4", "mov", "m4v", "avi", "mkv", "webm", "wmv", "mpg", "mpeg", "mxf", "r3d", "braw"],
  audio: ["mp3", "wav", "aac", "m4a", "flac", "ogg", "oga", "opus", "aif", "aiff", "wma"],
  pdf: ["pdf"],
  document: ["doc", "docx", "dot", "dotx", "odt", "rtf", "txt", "pages", "epub"],
  markdown: ["md", "markdown", "mdx", "mdown", "mkd", "mkdn"],
  spreadsheet: ["xls", "xlsx", "xlsm", "ods", "csv", "tsv", "numbers"],
  presentation: ["ppt", "pptx", "pps", "ppsx", "odp", "key"],
  design: [
    "psd",
    "psb",
    "psdt",
    "ai",
    "ait",
    "eps",
    "indd",
    "indt",
    "idml",
    "sketch",
    "fig",
    "xd",
    "afdesign",
    "afphoto",
    "afpub",
    "cdr",
    "xcf",
    "procreate",
  ],
  archive: ["zip", "rar", "7z", "tar", "gz", "tgz", "bz2", "xz", "zst"],
  font: ["ttf", "otf", "woff", "woff2", "ttc", "eot"],
  "3d": [
    "glb",
    "gltf",
    "obj",
    "fbx",
    "stl",
    "usd",
    "usda",
    "usdc",
    "usdz",
    "blend",
    "3ds",
    "dae",
    "ply",
    "3mf",
    "c4d",
    "skp",
    "max",
    "ma",
    "mb",
  ],
  other: [],
};

const KIND_BY_EXTENSION: ReadonlyMap<string, FileKind> = new Map(
  FileKind.literals.flatMap((kind) => KIND_EXTENSIONS[kind].map((extension) => [extension, kind] as const)),
);

const MEDIA_TYPES: Readonly<Record<string, string>> = {
  pdf: "application/pdf",
  aac: "audio/aac",
  flac: "audio/flac",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  oga: "audio/ogg",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  wav: "audio/wav",
  avif: "image/avif",
  bmp: "image/bmp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  markdown: "text/markdown",
  md: "text/markdown",
  mdown: "text/markdown",
  mdx: "text/markdown",
  mkd: "text/markdown",
  mkdn: "text/markdown",
  png: "image/png",
  svg: "image/svg+xml",
  tif: "image/tiff",
  tiff: "image/tiff",
  webp: "image/webp",
  m4v: "video/mp4",
  mov: "video/quicktime",
  mp4: "video/mp4",
  webm: "video/webm",
};

export const PAGE_EXTENSIONS: ReadonlyArray<string> = ["html", "htm"];

const WEB_DOCUMENT_EXTENSIONS = new Set([...PAGE_EXTENSIONS, "svg"]);

const extensionOf = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot <= 0 ? "" : name.slice(dot + 1).toLowerCase();
};

export const extensionsOf = (kind: FileKind) => KIND_EXTENSIONS[kind];

export const fileKindOf = (name: string): FileKind => KIND_BY_EXTENSION.get(extensionOf(name)) ?? "other";

export const mediaTypeOf = (name: string): string | undefined => MEDIA_TYPES[extensionOf(name)];

const MEDIA_KINDS = ["image", "video", "audio"] as const;

export const mediaKindOf = (name: string) => {
  const type = mediaTypeOf(name);
  return MEDIA_KINDS.find((kind) => type?.startsWith(`${kind}/`));
};

export const isPageFile = (name: string) => PAGE_EXTENSIONS.includes(extensionOf(name));

export const isWebDocument = (name: string) => WEB_DOCUMENT_EXTENSIONS.has(extensionOf(name));
