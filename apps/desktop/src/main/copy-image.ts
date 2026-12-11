import { readFile, stat } from "node:fs/promises";
import { mediaTypeOf } from "@starlight/contracts";
import { readImageDimensions } from "@starlight/host/image-dimensions";
import { LARGEST_RENDITION_SIZE } from "#shared/renditions.ts";
import { writeClipboardImage } from "./clipboard-formats.ts";
import type { ReadStill } from "./stills.ts";

const renderPng = async (readStill: ReadStill, path: string) => {
  const dimensions = await readImageDimensions(path, (await stat(path)).size);
  const image = await readStill(
    path,
    dimensions ? Math.max(dimensions.width, dimensions.height) : LARGEST_RENDITION_SIZE,
  );
  if (!image) throw new Error("Can’t read this image.");
  return new Blob([new Uint8Array(image.toPNG())]);
};

export const copyImage = async (readStill: ReadStill, path: string) => {
  const original = new Blob([await readFile(path)], { type: mediaTypeOf(path) ?? "" });
  await writeClipboardImage(original, () => renderPng(readStill, path));
};
