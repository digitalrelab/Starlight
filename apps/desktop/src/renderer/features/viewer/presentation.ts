import { type Entry, type FileSource, MAX_TEXT_BYTES, mediaTypeOf } from "@starlight/client";
import { fileUrl } from "#shared/files.ts";
import { renditionUrl } from "#shared/renditions.ts";

type PicturePresentation = "image" | "rendition";

export type PlayerPresentation = "video" | "audio";

type MediaPresentation = PicturePresentation | PlayerPresentation;

type Presentation = MediaPresentation | "pdf" | "markdown" | "text" | "none";

const COVER_PIXELS = 1024;

const RENDITION_ONLY_TYPES = new Set(["image/heic", "image/heif", "image/tiff"]);

const ANIMATED_OR_VECTOR_TYPES = new Set(["image/avif", "image/gif", "image/svg+xml", "image/webp"]);

export const mediaPresentationOf = (name: string): MediaPresentation | undefined => {
  const type = mediaTypeOf(name);
  if (type?.startsWith("video/")) return "video";
  if (type?.startsWith("audio/")) return "audio";
  if (!type?.startsWith("image/")) return undefined;
  return RENDITION_ONLY_TYPES.has(type) ? "rendition" : "image";
};

export const isPicture = (presentation: Presentation | undefined): presentation is PicturePresentation =>
  presentation === "image" || presentation === "rendition";

export const presentationOf = ({ name, size }: Entry): Presentation => {
  const media = mediaPresentationOf(name);
  if (media) return media;
  const type = mediaTypeOf(name);
  if (type === "application/pdf") return "pdf";
  if (size > MAX_TEXT_BYTES) return "none";
  return type === "text/markdown" ? "markdown" : "text";
};

export const coverUrl = ({ token }: FileSource) => renditionUrl(token, COVER_PIXELS);

const screenPixels = () => Math.max(window.screen.width, window.screen.height) * window.devicePixelRatio;

export const pictureUrl = ({ token }: FileSource, presentation: PicturePresentation) =>
  presentation === "image" ? fileUrl(token) : renditionUrl(token, screenPixels());

export const embeddedPictureUrl = ({ token }: FileSource, name: string, width: number) =>
  ANIMATED_OR_VECTOR_TYPES.has(mediaTypeOf(name) ?? "")
    ? fileUrl(token)
    : renditionUrl(token, width * window.devicePixelRatio);
