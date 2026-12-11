import { Schema } from "effect";

export const ChatImageType = Schema.Literals(["image/png", "image/jpeg", "image/gif", "image/webp"]);
export type ChatImageType = typeof ChatImageType.Type;

export const isChatImageType = Schema.is(ChatImageType);

export const GeneratedMediaType = Schema.Literals([
  ...ChatImageType.literals,
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/ogg",
  "audio/flac",
]);
export type GeneratedMediaType = typeof GeneratedMediaType.Type;

export const MEDIA_EXTENSIONS: Readonly<Record<GeneratedMediaType, string>> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
  "audio/ogg": "ogg",
  "audio/flac": "flac",
};
