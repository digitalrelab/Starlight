import { extname } from "node:path";
import type { Dimensions } from "@starlight/contracts";
import type { Extractor, SourceEntry } from "@starlight/core";
import { Effect, Option } from "effect";
import { AUDIO_EXTENSIONS, readAudioHeader } from "./audio/index.ts";
import { IMAGE_EXTENSIONS, readImageDimensions } from "./images/index.ts";
import { readVideoHeader, VIDEO_EXTENSIONS } from "./videos/index.ts";

const extensionOf = (entry: SourceEntry) => extname(entry.id).toLowerCase();

const isReadable = (entry: SourceEntry, extensions: ReadonlySet<string>) =>
  entry.kind === "file" && entry.size > 0 && extensions.has(extensionOf(entry));

const probe = <A>(read: () => Promise<A | null>) =>
  Effect.tryPromise(read).pipe(
    Effect.orElseSucceed(() => null),
    Effect.map(Option.fromNullishOr),
  );

export const dimensionsExtractor: Extractor<Dimensions> = {
  version: 2,
  accepts: (entry) =>
    isReadable(entry, IMAGE_EXTENSIONS) ||
    isReadable(entry, VIDEO_EXTENSIONS) ||
    isReadable(entry, AUDIO_EXTENSIONS),
  extract: (entry) =>
    probe(async () => {
      const extension = extensionOf(entry);
      if (IMAGE_EXTENSIONS.has(extension)) return readImageDimensions(entry.id, entry.size);
      if (AUDIO_EXTENSIONS.has(extension)) return (await readAudioHeader(entry.id)).cover;
      return (await readVideoHeader(entry.id, entry.size))?.dimensions ?? null;
    }),
};

export const durationExtractor: Extractor<number> = {
  version: 2,
  accepts: (entry) => isReadable(entry, VIDEO_EXTENSIONS) || isReadable(entry, AUDIO_EXTENSIONS),
  extract: (entry) =>
    probe(async () =>
      AUDIO_EXTENSIONS.has(extensionOf(entry))
        ? (await readAudioHeader(entry.id)).duration
        : ((await readVideoHeader(entry.id, entry.size))?.duration ?? null),
    ),
};
