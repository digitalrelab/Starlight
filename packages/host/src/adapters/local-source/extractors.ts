import { extname } from "node:path";
import type { Dimensions } from "@starlight/contracts";
import type { Extractor, SourceEntry } from "@starlight/core";
import { Effect, Option } from "effect";
import { AUDIO_EXTENSIONS, readAudioHeader } from "./audio/index.ts";
import { IMAGE_EXTENSIONS, readImageDimensions } from "./images/index.ts";
import { readVideoHeader, VIDEO_EXTENSIONS } from "./videos/index.ts";

type Read<A> = (entry: SourceEntry) => Promise<A | null>;

interface Format {
  readonly extensions: ReadonlySet<string>;
  readonly dimensions: Read<Dimensions>;
  readonly duration?: Read<number>;
}

const FORMATS: ReadonlyArray<Format> = [
  { extensions: IMAGE_EXTENSIONS, dimensions: ({ id, size }) => readImageDimensions(id, size) },
  {
    extensions: VIDEO_EXTENSIONS,
    dimensions: async ({ id, size }) => (await readVideoHeader(id, size))?.dimensions ?? null,
    duration: async ({ id, size }) => (await readVideoHeader(id, size))?.duration ?? null,
  },
  {
    extensions: AUDIO_EXTENSIONS,
    dimensions: async ({ id }) => (await readAudioHeader(id)).cover,
    duration: async ({ id }) => (await readAudioHeader(id)).duration,
  },
];

const readerOf = <A>(entry: SourceEntry, select: (format: Format) => Read<A> | undefined) => {
  if (entry.kind !== "file" || entry.size === 0) return undefined;
  const extension = extname(entry.id).toLowerCase();
  const format = FORMATS.find(({ extensions }) => extensions.has(extension));
  return format && select(format);
};

const extractor = <A>(version: number, select: (format: Format) => Read<A> | undefined): Extractor<A> => ({
  version,
  accepts: (entry) => readerOf(entry, select) !== undefined,
  extract: (entry) =>
    Effect.tryPromise(async () => (await readerOf(entry, select)?.(entry)) ?? null).pipe(
      Effect.orElseSucceed(() => null),
      Effect.map(Option.fromNullishOr),
    ),
});

export const dimensionsExtractor = extractor(2, (format) => format.dimensions);

export const durationExtractor = extractor(2, (format) => format.duration);
