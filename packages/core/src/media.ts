import type {
  DirectoryError,
  EntryId,
  EntryRef,
  Media,
  MediaAppearance,
  MediaUpdate,
  ProjectId,
  SourceId,
} from "@starlight/contracts";
import { Array as Arr, Context, Effect, Layer, Stream } from "effect";
import { EntryIndex } from "./entry-index.ts";
import { Catalog } from "./catalog.ts";
import {
  FileTokens,
  type FoundEntry,
  type IdentifiedEntry,
  type ProbedFacts,
  type SourceChange,
} from "./ports.ts";
import { hasTransparency } from "./processors/traits.ts";
import { Projects } from "./projects.ts";
import { SourceWatch } from "./source-watch.ts";

const SAMPLE_CONCURRENCY = 3;

const isIdentified = (entry: FoundEntry): entry is FoundEntry & IdentifiedEntry => entry.fileId !== null;

const touches = (directory: EntryId) => (change: SourceChange) =>
  change._tag === "Resync" || change.directories.includes(directory);

export class MediaLibrary extends Context.Service<
  MediaLibrary,
  {
    readonly list: (
      projectId: ProjectId,
      directory: EntryRef | null,
    ) => Effect.Effect<ReadonlyArray<Media>, DirectoryError>;
    readonly known: (entries: ReadonlyArray<FoundEntry>) => Effect.Effect<ReadonlyArray<Media>>;
    readonly process: (
      projectId: ProjectId,
      directory: EntryRef | null,
    ) => Stream.Stream<ReadonlyArray<MediaUpdate>, DirectoryError>;
  }
>()("@starlight/core/MediaLibrary") {
  static readonly layer = Layer.effect(MediaLibrary)(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const tokens = yield* FileTokens;
      const catalog = yield* Catalog;
      const index = yield* EntryIndex;
      const sourceWatch = yield* SourceWatch;

      const locate = Effect.fnUntraced(function* (projectId: ProjectId, requested: EntryRef) {
        const located = yield* projects.locateDirectory(projectId, requested);
        const { driver, directory } = located;
        const files = yield* index.bind(
          located,
          (yield* driver.list(directory.id)).filter((entry) => entry.kind === "file"),
        );
        const thumbnails = yield* catalog.probe("thumbnail", driver, files, directory);
        return { driver, directory, thumbnails, media: files.filter((entry) => thumbnails.has(entry.id)) };
      });

      const appearances = Effect.fnUntraced(function* (entries: ReadonlyArray<IdentifiedEntry>) {
        const placeholders = yield* catalog.processed("placeholder", entries);
        const traits = yield* catalog.processed("traits", entries);
        return ({ id }: IdentifiedEntry): MediaAppearance => ({
          placeholder: placeholders.get(id) ?? null,
          transparent: hasTransparency(traits.get(id) ?? []),
        });
      });

      const describe = Effect.fnUntraced(function* (
        source: SourceId,
        media: ReadonlyArray<IdentifiedEntry>,
        thumbnails: ReadonlyMap<EntryId, ProbedFacts["thumbnail"]>,
        durations: ReadonlyMap<EntryId, ProbedFacts["duration"]>,
      ) {
        const appearanceOf = yield* appearances(media);
        return media.flatMap((entry): ReadonlyArray<Media> => {
          const thumbnail = thumbnails.get(entry.id);
          if (!thumbnail) return [];
          return [
            {
              fileId: entry.fileId,
              thumbnail,
              duration: durations.get(entry.id) ?? null,
              ...appearanceOf(entry),
              token: tokens.issue({ source, id: entry.id }, entry),
            },
          ];
        });
      });

      const knownIn = (entries: Arr.NonEmptyReadonlyArray<FoundEntry & IdentifiedEntry>) =>
        Effect.gen(function* () {
          const { source } = Arr.headNonEmpty(entries);
          const driver = yield* projects.driverFor(source);
          const thumbnails = yield* catalog.cachedProbe("thumbnail", driver, entries);
          const media = entries.filter((entry) => thumbnails.has(entry.id));
          const durations = yield* catalog.cachedProbe("duration", driver, media);
          return yield* describe(source, media, thumbnails, durations);
        }).pipe(Effect.orElseSucceed((): ReadonlyArray<Media> => []));

      const processDirectory = (projectId: ProjectId, requested: EntryRef) =>
        Stream.unwrap(
          Effect.map(locate(projectId, requested), ({ driver, media }) =>
            catalog
              .process(driver, media, SAMPLE_CONCURRENCY)
              .pipe(
                Stream.mapEffect((batch) =>
                  Effect.map(appearances(batch), (appearanceOf) =>
                    batch.map((entry): MediaUpdate => ({ fileId: entry.fileId, ...appearanceOf(entry) })),
                  ),
                ),
              ),
          ),
        );

      return MediaLibrary.of({
        list: Effect.fn("MediaLibrary.list")(function* (projectId, requested) {
          if (!requested) return [];
          const { driver, directory, thumbnails, media } = yield* locate(projectId, requested);
          const durations = yield* catalog.probe("duration", driver, media, directory);
          return yield* describe(directory.source, media, thumbnails, durations);
        }),
        known: Effect.fn("MediaLibrary.known")(function* (entries) {
          const sources = Object.values(Arr.groupBy(entries.filter(isIdentified), ({ source }) => source));
          return (yield* Effect.forEach(sources, knownIn)).flat();
        }),
        process: (projectId, requested) =>
          requested === null
            ? Stream.empty
            : Stream.unwrap(
                Effect.map(projects.locateDirectory(projectId, requested), ({ directory }) =>
                  sourceWatch.changes(directory).pipe(
                    Stream.filter(touches(directory.id)),
                    Stream.switchMap(() => processDirectory(projectId, requested)),
                  ),
                ),
              ),
      });
    }),
  );
}
