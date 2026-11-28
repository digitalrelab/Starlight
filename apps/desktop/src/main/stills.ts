import { mediaTypeOf } from "@starlight/contracts";
import { nativeImage, screen } from "electron";
import { parseFile, selectCover } from "music-metadata";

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

export const readStill = async (path: string, pixels: number) => {
  const image = await (mediaTypeOf(path)?.startsWith("audio/")
    ? readCover(path, pixels)
    : readThumbnail(path, pixels));
  return image && !image.isEmpty() ? image : null;
};
