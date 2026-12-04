import { isPageFile, type SourceId } from "@starlight/contracts";
import { Array as Arr, type Duration, Effect, Layer, Option, Stream } from "effect";
import { Catalog } from "./catalog.ts";
import { EntryIndex } from "./entry-index.ts";
import { keepRunning } from "./keep-running.ts";
import {
  EntryStore,
  type IdentifiedEntry,
  type SourceDriver,
  SourceDrivers,
  type UncatalogedEntry,
} from "./ports.ts";

const PAGE_SIZE = 512;
const SAMPLE_CONCURRENCY = 1;
const SETTLE: Duration.Input = "2 seconds";

const isIdentified = (entry: UncatalogedEntry): entry is UncatalogedEntry & IdentifiedEntry =>
  entry.fileId !== null;

export const CatalogerLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const store = yield* EntryStore;
    const drivers = yield* SourceDrivers;
    const catalog = yield* Catalog;
    const index = yield* EntryIndex;

    const catalogDirectory = Effect.fnUntraced(function* (
      source: SourceId,
      driver: SourceDriver,
      version: number,
      entries: Arr.NonEmptyReadonlyArray<UncatalogedEntry>,
    ) {
      const directory = { source, id: Arr.headNonEmpty(entries).parent };
      const candidates = entries.filter(isIdentified).filter(driver.extractors.thumbnail.accepts);
      if (candidates.length > 0) {
        if (Option.isNone(yield* Effect.option(driver.stat(directory.id)))) return;
        const thumbnails = yield* catalog.directory("thumbnail", driver, directory, candidates);
        const sampled = candidates.filter((entry) => thumbnails.has(entry.id) && !isPageFile(entry.name));
        yield* catalog.directory("dimensions", driver, directory, candidates);
        yield* catalog.directory("duration", driver, directory, candidates);
        yield* Stream.runDrain(catalog.process(driver, sampled, SAMPLE_CONCURRENCY));
      }
      yield* store.markCataloged(source, entries, version);
    });

    const sweep = (
      source: SourceId,
      driver: SourceDriver,
      version: number,
      after: UncatalogedEntry | null,
    ): Effect.Effect<void> =>
      Effect.flatMap(store.uncataloged(source, version, after, PAGE_SIZE), (page) => {
        const last = page.at(-1);
        if (!last) return Effect.void;
        return Effect.forEach(
          Object.values(Arr.groupBy(page, (entry) => entry.parent)),
          (entries) => catalogDirectory(source, driver, version, entries),
          { discard: true },
        ).pipe(Effect.andThen(sweep(source, driver, version, last)));
      });

    yield* Stream.concat(Stream.succeed(undefined), index.changes).pipe(
      Stream.debounce(SETTLE),
      Stream.runForEach(() =>
        Effect.forEach(
          drivers,
          ([source, driver]) => sweep(source, driver, catalog.versionOf(driver), null),
          { discard: true },
        ),
      ),
      keepRunning("Cataloging"),
      Effect.forkScoped,
    );
  }),
);
