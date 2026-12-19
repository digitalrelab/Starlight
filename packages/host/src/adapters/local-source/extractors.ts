import { extname } from "node:path";
import { type Dimensions, PAGE_EXTENSIONS, PAGE_VIEWPORT } from "@starlight/contracts";
import type { Extractor, Extractors, FileSnapshot } from "@starlight/core";
import { Effect, Option } from "effect";
import type { Desktop } from "#adapters/desktop.ts";
import { AUDIO_EXTENSIONS, readAudioCover, readAudioDuration } from "./audio/index.ts";
import { IMAGE_EXTENSIONS, readImageDimensions } from "./images/index.ts";
import { readVideoHeader, VIDEO_EXTENSIONS } from "./videos/index.ts";

const PDF_EXTENSIONS = new Set([".pdf"]);

const PAGE_FILE_EXTENSIONS = new Set(PAGE_EXTENSIONS.map((extension) => `.${extension}`));

type Read<A> = (file: FileSnapshot) => Effect.Effect<Option.Option<A>>;

interface Format {
  readonly extensions: ReadonlySet<string>;
  readonly thumbnail: Read<Dimensions>;
  readonly dimensions?: Read<Dimensions>;
  readonly duration?: Read<number>;
}

const reader =
  <A>(read: (file: FileSnapshot) => Promise<A | null>): Read<A> =>
  (file) =>
    Effect.tryPromise(() => read(file)).pipe(
      Effect.orElseSucceed(() => null),
      Effect.map(Option.fromNullishOr),
    );

const perSnapshot = <A>(load: (file: FileSnapshot) => Promise<A>) => {
  const reads = new WeakMap<FileSnapshot, Promise<A>>();
  return (file: FileSnapshot) => {
    const known = reads.get(file);
    if (known) return known;
    const reading = load(file);
    reads.set(file, reading);
    void reading.catch(() => reads.delete(file));
    return reading;
  };
};

const imageDimensions = reader(perSnapshot(({ id, size }) => readImageDimensions(id, size)));
const videoHeader = perSnapshot(({ id, size }) => readVideoHeader(id, size));
const videoDimensions = reader(async (file) => (await videoHeader(file))?.dimensions ?? null);

const FORMATS: ReadonlyArray<Format> = [
  { extensions: IMAGE_EXTENSIONS, thumbnail: imageDimensions, dimensions: imageDimensions },
  {
    extensions: VIDEO_EXTENSIONS,
    thumbnail: videoDimensions,
    dimensions: videoDimensions,
    duration: reader(async (file) => (await videoHeader(file))?.duration ?? null),
  },
  {
    extensions: AUDIO_EXTENSIONS,
    thumbnail: reader(readAudioCover),
    duration: reader(readAudioDuration),
  },
  { extensions: PAGE_FILE_EXTENSIONS, thumbnail: () => Effect.succeed(Option.some(PAGE_VIEWPORT)) },
];

export const makeExtractors = ({ measurePdf }: Desktop["Service"]): Extractors => {
  const formats: ReadonlyArray<Format> = [
    ...FORMATS,
    { extensions: PDF_EXTENSIONS, thumbnail: ({ id }) => measurePdf(id) },
  ];

  const extractor = <A>(version: number, select: (format: Format) => Read<A> | undefined): Extractor<A> => {
    const readerOf = (file: FileSnapshot) => {
      if (file.kind !== "file" || file.size === 0) return undefined;
      const extension = extname(file.id).toLowerCase();
      const format = formats.find(({ extensions }) => extensions.has(extension));
      return format && select(format);
    };
    return {
      version,
      accepts: (entry) => readerOf(entry) !== undefined,
      extract: (file) => readerOf(file)?.(file) ?? Effect.succeedNone,
    };
  };

  return {
    thumbnail: extractor(1, (format) => format.thumbnail),
    dimensions: extractor(3, (format) => format.dimensions),
    duration: extractor(3, (format) => format.duration),
  };
};
