import { extname } from "node:path";
import type { Dimensions } from "@starlight/contracts";
import type { Extractor, Extractors, SourceEntry, Visuals } from "@starlight/core";
import { Effect, Option } from "effect";
import type { Desktop } from "#adapters/desktop.ts";
import { AUDIO_EXTENSIONS, readAudioCover, readAudioDuration } from "./audio/index.ts";
import { IMAGE_EXTENSIONS, readImageDimensions } from "./images/index.ts";
import { readVideoHeader, VIDEO_EXTENSIONS } from "./videos/index.ts";

const PDF_EXTENSIONS = new Set([".pdf"]);

type Read<A> = (entry: SourceEntry) => Effect.Effect<Option.Option<A>>;

interface Format {
  readonly extensions: ReadonlySet<string>;
  readonly visuals: Read<Visuals>;
  readonly duration?: Read<number>;
}

const reader =
  <A>(read: (entry: SourceEntry) => Promise<A | null>): Read<A> =>
  (entry) =>
    Effect.tryPromise(() => read(entry)).pipe(
      Effect.orElseSucceed(() => null),
      Effect.map(Option.fromNullishOr),
    );

const visualsFrom =
  (visualsOf: (size: Dimensions) => Visuals) =>
  (read: Read<Dimensions>): Read<Visuals> =>
  (entry) =>
    Effect.map(read(entry), Option.map(visualsOf));

const originalVisuals = visualsFrom((size) => ({ dimensions: size, thumbnail: size }));

const thumbnailVisuals = visualsFrom((size) => ({ dimensions: null, thumbnail: size }));

const FORMATS: ReadonlyArray<Format> = [
  {
    extensions: IMAGE_EXTENSIONS,
    visuals: originalVisuals(reader(({ id, size }) => readImageDimensions(id, size))),
  },
  {
    extensions: VIDEO_EXTENSIONS,
    visuals: originalVisuals(
      reader(async ({ id, size }) => (await readVideoHeader(id, size))?.dimensions ?? null),
    ),
    duration: reader(async ({ id, size }) => (await readVideoHeader(id, size))?.duration ?? null),
  },
  {
    extensions: AUDIO_EXTENSIONS,
    visuals: thumbnailVisuals(reader(({ id }) => readAudioCover(id))),
    duration: reader(({ id }) => readAudioDuration(id)),
  },
];

export const makeExtractors = ({ measurePdf }: Desktop["Service"]): Extractors => {
  const formats: ReadonlyArray<Format> = [
    ...FORMATS,
    { extensions: PDF_EXTENSIONS, visuals: thumbnailVisuals(({ id }) => measurePdf(id)) },
  ];

  const extractor = <A>(version: number, select: (format: Format) => Read<A> | undefined): Extractor<A> => {
    const readerOf = (entry: SourceEntry) => {
      if (entry.kind !== "file" || entry.size === 0) return undefined;
      const extension = extname(entry.id).toLowerCase();
      const format = formats.find(({ extensions }) => extensions.has(extension));
      return format && select(format);
    };
    return {
      version,
      accepts: (entry) => readerOf(entry) !== undefined,
      extract: (entry) => readerOf(entry)?.(entry) ?? Effect.succeedNone,
    };
  };

  return {
    visuals: extractor(3, (format) => format.visuals),
    duration: extractor(3, (format) => format.duration),
  };
};
