import { isPageFile, mediaTypeOf } from "@starlight/contracts";
import { type NativeImage, nativeImage, screen } from "electron";
import { parseFile, selectCover } from "music-metadata";
import type { SnapshotPage } from "./page-snapshots.ts";

const pictureOf = async (path: string) => {
  try {
    return selectCover((await parseFile(path, { duration: false, skipPostHeaders: true })).common.picture);
  } catch {
    return null;
  }
};

const readCover = async (path: string, pixels: number) => {
  const picture = await pictureOf(path);
  if (!picture) return null;
  const image = nativeImage.createFromBuffer(Buffer.from(picture.data));
  const { width, height } = image.getSize();
  const fit = pixels / Math.max(width, height);
  return fit < 1
    ? image.resize({ width: Math.round(width * fit), height: Math.round(height * fit), quality: "good" })
    : image;
};

const readThumbnail = (path: string, pixels: number) => {
  const points = Math.ceil(pixels / screen.getPrimaryDisplay().scaleFactor);
  return nativeImage.createThumbnailFromPath(path, { width: points, height: points });
};

type ReadImage = (path: string, pixels: number) => Promise<NativeImage | null>;

export const createStillReader = (snapshotPage: SnapshotPage) => {
  const readerOf = (path: string): ReadImage => {
    if (isPageFile(path)) return snapshotPage;
    return mediaTypeOf(path)?.startsWith("audio/") ? readCover : readThumbnail;
  };
  return async (path: string, pixels: number) => {
    const image = await readerOf(path)(path, pixels);
    return image && !image.isEmpty() ? image : null;
  };
};

export type ReadStill = ReturnType<typeof createStillReader>;
