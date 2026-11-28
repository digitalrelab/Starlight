import type { Dimensions } from "@starlight/contracts";
import { parseFile, selectCover } from "music-metadata";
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

const readDuration = async (path: string, wholeFile: boolean) => {
  const { format } = await parseFile(path, {
    skipPostHeaders: true,
    skipCovers: true,
    duration: wholeFile,
  });
  return format.duration && Number.isFinite(format.duration) ? format.duration : null;
};

export const readAudioDuration = async (path: string) =>
  (await readDuration(path, false)) ?? (await readDuration(path, true));
