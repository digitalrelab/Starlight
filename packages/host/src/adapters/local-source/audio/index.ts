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

export interface AudioHeader {
  readonly cover: Dimensions | null;
  readonly duration: number | null;
}

export const readAudioHeader = async (path: string): Promise<AudioHeader> => {
  const { common, format } = await parseFile(path, { skipPostHeaders: true });
  const { duration } = format;
  const picture = selectCover(common.picture);
  const cover = picture && measureImage(picture.data);
  return {
    cover: cover ? { width: cover.width, height: cover.height } : null,
    duration: duration !== undefined && Number.isFinite(duration) ? duration : null,
  };
};
