import { createReadStream } from "node:fs";
import type { Dimensions } from "@starlight/contracts";
import type { FileSnapshot } from "@starlight/core";
import { type IAudioMetadata, parseFile, parseStream, selectCover } from "music-metadata";
import { measureImage } from "#adapters/local-source/images/index.ts";

export const AUDIO_EXTENSIONS = new Set([
  ".mp3",
  ".m4a",
  ".aac",
  ".flac",
  ".ogg",
  ".oga",
  ".opus",
  ".wav",
  ".aif",
  ".aiff",
  ".wma",
]);

const durations = new WeakMap<FileSnapshot, number | null>();

export const readAudioCover = async (file: FileSnapshot): Promise<Dimensions | null> => {
  const metadata = await parseFile(file.id, { skipPostHeaders: true });
  durations.set(file, durationOf(metadata));
  const picture = selectCover(metadata.common.picture);
  const cover = picture && measureImage(picture.data);
  return cover ? { width: cover.width, height: cover.height } : null;
};

const durationOf = ({ format: { duration } }: IAudioMetadata) =>
  duration && Number.isFinite(duration) ? duration : null;

const scanDuration = async (path: string) => {
  const stream = createReadStream(path);
  try {
    return durationOf(await parseStream(stream, { path }, { skipCovers: true, duration: true }));
  } finally {
    stream.destroy();
  }
};

export const readAudioDuration = async (file: FileSnapshot) => {
  const duration = durations.has(file)
    ? durations.get(file)
    : durationOf(await parseFile(file.id, { skipPostHeaders: true, skipCovers: true }));
  return duration ?? scanDuration(file.id);
};
