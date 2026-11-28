import type { EntryId, SourceId } from "@starlight/contracts";
import { type Duration, Effect, Layer, Option, Stream } from "effect";
import { Catalog } from "./catalog.ts";
import { EntryIndex } from "./entry-index.ts";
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

const byParent = (entries: ReadonlyArray<UncatalogedEntry>) => {
  const groups = new Map<EntryId, Array<UncatalogedEntry>>();
  for (const entry of entries) {
    const group = groups.get(entry.parent);
    if (group) group.push(entry);
    else groups.set(entry.parent, [entry]);
  }
  return groups;
};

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
      parent: EntryId,
      entries: ReadonlyArray<UncatalogedEntry>,
    ) {
      const directory = { source, id: parent };
      const candidates = entries.filter(isIdentified).filter(driver.extractors.dimensions.accepts);
      if (candidates.length > 0) {
        if (Option.isNone(yield* Effect.option(driver.stat(parent)))) return;
        const dimensions = yield* catalog.directory("dimensions", driver, directory, candidates);
        const media = candidates.filter((entry) => dimensions.has(entry.id));
        yield* catalog.directory("duration", driver, directory, media);
        yield* Stream.runDrain(catalog.process(driver, directory, media, SAMPLE_CONCURRENCY));
      }
      yield* store.markCataloged(source, entries, version);
    });

    const sweep = Effect.fnUntraced(function* (source: SourceId, driver: SourceDriver) {
      const version = catalog.versionOf(driver);
      let after: UncatalogedEntry | null = null;
      while (true) {
        const page: ReadonlyArray<UncatalogedEntry> = yield* store.uncataloged(
          source,
          version,
          after,
          PAGE_SIZE,
        );
        const last = page.at(-1);
        if (!last) return;
        for (const [parent, entries] of byParent(page)) {
          yield* catalogDirectory(source, driver, version, parent, entries);
        }
        after = last;
      }
    });

    yield* Stream.concat(Stream.succeed(undefined), index.updates).pipe(
      Stream.debounce(SETTLE),
      Stream.runForEach(() =>
        Effect.forEach(drivers, ([source, driver]) => sweep(source, driver), { discard: true }),
      ),
      Effect.catchCause((cause) => Effect.logWarning("Cataloging stopped", cause)),
      Effect.forkScoped,
    );
  }),
);
