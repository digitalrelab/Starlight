import { type ChatImageType, isChatImageType, mediaTypeOf } from "@starlight/contracts";
import { Data, Effect, Option } from "effect";
import { Base64 } from "effect/encoding";
import type { OpenedFile } from "./files.ts";
import type { AgentImage } from "./ports.ts";

const SIZE_LIMIT = 3.75 * 1024 * 1024;
const RENDITION_SIZES = [2048, 1024];

export class ImageNotShown extends Data.TaggedError("ImageNotShown")<{ readonly message: string }> {}

const toImage = (mediaType: ChatImageType, content: Uint8Array): AgentImage => ({
  _tag: "Image",
  mediaType,
  data: Base64.encode(content),
});

export const imageForAgent = Effect.fnUntraced(function* (file: OpenedFile) {
  const { name, size } = file.entry;
  const type = mediaTypeOf(name);
  if (isChatImageType(type) && size <= SIZE_LIMIT) return toImage(type, yield* file.read(size));
  for (const pixels of RENDITION_SIZES) {
    const rendition = Option.getOrNull(yield* file.rendition(pixels));
    if (!rendition || !isChatImageType(rendition.mediaType)) {
      return yield* new ImageNotShown({ message: "Starlight can't show this image." });
    }
    if (rendition.content.length <= SIZE_LIMIT) return toImage(rendition.mediaType, rendition.content);
  }
  return yield* new ImageNotShown({ message: "The image is too large to view." });
});
