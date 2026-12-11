import { stat } from "node:fs/promises";
import { readImageDimensions } from "@starlight/host/image-dimensions";
import { clipboard, ClipboardItem } from "electron";
import type { ReadStill } from "./stills.ts";

const UNMEASURED_PIXELS = 2048;

export const copyImage = async (readStill: ReadStill, path: string) => {
  const dimensions = await readImageDimensions(path, (await stat(path)).size);
  const image = await readStill(
    path,
    dimensions ? Math.max(dimensions.width, dimensions.height) : UNMEASURED_PIXELS,
  );
  if (!image) throw new Error("Can’t read this image.");
  await clipboard.write([new ClipboardItem({ "image/png": new Blob([new Uint8Array(image.toPNG())]) })]);
};
