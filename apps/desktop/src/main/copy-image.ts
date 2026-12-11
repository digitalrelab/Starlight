import { stat } from "node:fs/promises";
import { readImageDimensions } from "@starlight/host/image-dimensions";
import { LARGEST_RENDITION_SIZE } from "#shared/renditions.ts";
import { writeClipboard } from "./clipboard-formats.ts";
import type { ReadStill } from "./stills.ts";

export const copyImage = async (readStill: ReadStill, path: string) => {
  const dimensions = await readImageDimensions(path, (await stat(path)).size);
  const image = await readStill(
    path,
    dimensions ? Math.max(dimensions.width, dimensions.height) : LARGEST_RENDITION_SIZE,
  );
  if (!image) throw new Error("Can’t read this image.");
  await writeClipboard("png", new Uint8Array(image.toPNG()));
};
