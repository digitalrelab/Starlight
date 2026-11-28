import { createReadStream } from "node:fs";
import type { Dimensions } from "@starlight/contracts";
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

export const readAudioCover = async (path: string): Promise<Dimensions | null> => {
  const { common } = await parseFile(path, { skipPostHeaders: true });
  const picture = selectCover(common.picture);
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

export const readAudioDuration = async (path: string) =>
  durationOf(await parseFile(path, { skipPostHeaders: true, skipCovers: true })) ??
  (await scanDuration(path));
