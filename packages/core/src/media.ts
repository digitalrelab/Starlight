import type {
  DirectoryError,
  EntryId,
  EntryRef,
  Media,
  MediaAppearance,
  MediaUpdate,
  ProjectId,
  Property,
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

const appearanceOf = (
  placeholder: string | null = null,
  traits: ReadonlyArray<Property> = [],
): MediaAppearance => ({ placeholder, transparent: hasTransparency(traits) });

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
        const visuals = yield* catalog.directory("visuals", driver, directory, files);
        return {
          driver,
          directory,
          visuals,
          media: files.filter((entry) => visuals.get(entry.id)?.thumbnail),
        };
      });

      const describe = Effect.fnUntraced(function* (
        source: SourceId,
        media: ReadonlyArray<IdentifiedEntry>,
        visuals: ReadonlyMap<EntryId, ProbedFacts["visuals"]>,
        durations: ReadonlyMap<EntryId, ProbedFacts["duration"]>,
      ) {
        const placeholders = yield* catalog.processed("placeholder", media);
        const traits = yield* catalog.processed("traits", media);
        return media.flatMap((entry): ReadonlyArray<Media> => {
          const thumbnail = visuals.get(entry.id)?.thumbnail;
          if (!thumbnail) return [];
          return [
            {
              fileId: entry.fileId,
              thumbnail,
              duration: durations.get(entry.id) ?? null,
              ...appearanceOf(placeholders.get(entry.id), traits.get(entry.id)),
              token: tokens.issue({ source, id: entry.id }, entry),
            },
          ];
        });
      });

      const knownIn = (entries: Arr.NonEmptyReadonlyArray<FoundEntry & IdentifiedEntry>) =>
        Effect.gen(function* () {
          const { source } = Arr.headNonEmpty(entries);
          const driver = yield* projects.driverFor(source);
          const visuals = yield* catalog.probed("visuals", driver, entries);
          const media = entries.filter((entry) => visuals.get(entry.id)?.thumbnail);
          return yield* describe(source, media, visuals, yield* catalog.probed("duration", driver, media));
        }).pipe(Effect.orElseSucceed((): ReadonlyArray<Media> => []));

      const processDirectory = (projectId: ProjectId, requested: EntryRef) =>
        Stream.unwrap(
          Effect.map(locate(projectId, requested), ({ driver, directory, media }) =>
            catalog.process(driver, directory, media, SAMPLE_CONCURRENCY).pipe(
              Stream.map((batch) =>
                batch.flatMap(({ entry, facts }): ReadonlyArray<MediaUpdate> =>
                  facts
                    ? [
                        {
                          fileId: entry.fileId,
                          ...appearanceOf(facts.placeholder, facts.traits),
                        },
                      ]
                    : [],
                ),
              ),
              Stream.filter((updates) => updates.length > 0),
            ),
          ),
        );

      return MediaLibrary.of({
        list: Effect.fn("MediaLibrary.list")(function* (projectId, requested) {
          if (!requested) return [];
          const { driver, directory, visuals, media } = yield* locate(projectId, requested);
          const durations = yield* catalog.directory("duration", driver, directory, media);
          return yield* describe(directory.source, media, visuals, durations);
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
