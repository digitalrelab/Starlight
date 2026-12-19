import type { EntryId, EntryRef, FileId } from "@starlight/contracts";
import { Context, type Duration, Effect, Layer, Option, PubSub, RcMap, Stream } from "effect";
import { type FactFormat, probedFormats, processedFormats } from "./facts.ts";
import {
  type IdentifiedEntry,
  type Extractor,
  type FactName,
  FactStore,
  type FileSnapshot,
  type NewFact,
  type ProbedFacts,
  type ProcessedFacts,
  type SourceDriver,
  type StoredFact,
} from "./ports.ts";
import { processedNames, processSample, processors } from "./processors/index.ts";

const EXTRACT_CONCURRENCY = 32;
const BATCH_SIZE = 24;
const BATCH_WINDOW: Duration.Input = "300 millis";

type ProcessedName = keyof ProcessedFacts;

const probedFormat = <F extends keyof ProbedFacts>(fact: F): FactFormat<ProbedFacts[F]> =>
  probedFormats[fact];

const processedFormat = <F extends ProcessedName>(fact: F): FactFormat<ProcessedFacts[F]> =>
  processedFormats[fact];

type IdentifiedFile = FileSnapshot & Pick<IdentifiedEntry, "fileId">;

interface Processing {
  readonly driver: SourceDriver;
  readonly file: IdentifiedFile;
}

interface Extraction<A> {
  readonly extractor: Extractor<A>;
  readonly file: IdentifiedFile;
}

type Extractions<A> = RcMap.RcMap<Extraction<A>, Option.Option<A>>;

const makeExtractions = <A>() =>
  RcMap.make({ lookup: ({ extractor, file }: Extraction<A>) => extractor.extract(file) });

const snapshots = new WeakMap<IdentifiedFile, IdentifiedFile>();

const snapshotOf = (entry: IdentifiedFile): IdentifiedFile => {
  const known = snapshots.get(entry);
  if (known) return known;
  const { fileId, id, key, kind, size, modifiedAt } = entry;
  const snapshot = { fileId, id, key, kind, size, modifiedAt };
  snapshots.set(entry, snapshot);
  return snapshot;
};

const isFresh = (
  stored: StoredFact | undefined,
  file: IdentifiedFile,
  version: number,
): stored is StoredFact =>
  stored?.size === file.size && stored.modifiedAt === file.modifiedAt && stored.version === version;

const byFileId = (stored: ReadonlyArray<StoredFact>) =>
  new Map<FileId, StoredFact>(stored.map((fact) => [fact.fileId, fact]));

const readStored = <A>(
  format: FactFormat<A>,
  version: number,
  entries: ReadonlyArray<IdentifiedEntry>,
  stored: ReadonlyArray<StoredFact>,
) => {
  const known = byFileId(stored);
  const values = new Map<EntryId, A>();
  const stale: Array<IdentifiedEntry> = [];
  for (const entry of entries) {
    const found = known.get(entry.fileId);
    if (!isFresh(found, entry, version)) stale.push(entry);
    else if (found.value !== null) {
      const decoded = format.decode(found.value);
      if (Option.isSome(decoded)) values.set(entry.id, decoded.value);
      else stale.push(entry);
    }
  }
  return { values, stale };
};

const fileIdsOf = (files: ReadonlyArray<IdentifiedFile>) => files.map(({ fileId }) => fileId);

const newFact = <A>(
  { encode, propertiesOf }: FactFormat<A>,
  file: IdentifiedFile,
  version: number,
  value: Option.Option<A>,
): NewFact => ({
  fileId: file.fileId,
  size: file.size,
  modifiedAt: file.modifiedAt,
  version,
  value: Option.getOrNull(Option.map(value, encode)),
  properties: Option.toArray(value).flatMap(propertiesOf),
});

export class Catalog extends Context.Service<
  Catalog,
  {
    readonly probe: <F extends keyof ProbedFacts>(
      fact: F,
      driver: SourceDriver,
      entries: ReadonlyArray<IdentifiedEntry>,
      directory?: EntryRef,
    ) => Effect.Effect<ReadonlyMap<EntryId, ProbedFacts[F]>>;
    readonly entry: <F extends keyof ProbedFacts>(
      fact: F,
      driver: SourceDriver,
      entry: IdentifiedEntry,
    ) => Effect.Effect<Option.Option<ProbedFacts[F]>>;
    readonly probed: <F extends keyof ProbedFacts>(
      fact: F,
      driver: SourceDriver,
      entries: ReadonlyArray<IdentifiedEntry>,
    ) => Effect.Effect<ReadonlyMap<EntryId, ProbedFacts[F]>>;
    readonly processed: <F extends ProcessedName>(
      fact: F,
      entries: ReadonlyArray<IdentifiedEntry>,
    ) => Effect.Effect<ReadonlyMap<EntryId, ProcessedFacts[F]>>;
    readonly process: (
      driver: SourceDriver,
      entries: ReadonlyArray<IdentifiedEntry>,
      concurrency: number,
    ) => Stream.Stream<ReadonlyArray<IdentifiedEntry>>;
    readonly versionOf: (driver: SourceDriver) => number;
    readonly changes: Stream.Stream<void>;
  }
>()("@starlight/core/Catalog") {
  static readonly layer = Layer.effect(Catalog)(
    Effect.gen(function* () {
      const store = yield* FactStore;
      const saved = yield* PubSub.sliding<void>(1);
      const extractions: { readonly [F in keyof ProbedFacts]: Extractions<ProbedFacts[F]> } = {
        dimensions: yield* makeExtractions<ProbedFacts["dimensions"]>(),
        thumbnail: yield* makeExtractions<ProbedFacts["thumbnail"]>(),
        duration: yield* makeExtractions<ProbedFacts["duration"]>(),
      };

      const save = (fact: FactName, facts: ReadonlyArray<NewFact>) =>
        Effect.andThen(store.save(fact, facts), PubSub.publish(saved, undefined));

      const resolve = <A>(
        fact: FactName,
        format: FactFormat<A>,
        extractor: Extractor<A>,
        running: Extractions<A>,
        entries: ReadonlyArray<IdentifiedEntry>,
        stored: ReadonlyArray<StoredFact>,
      ) =>
        Effect.gen(function* () {
          const { values, stale } = readStored(format, extractor.version, entries, stored);
          if (stale.length === 0) return values;
          const extracted = yield* Effect.forEach(
            stale,
            (entry) =>
              Effect.map(RcMap.get(running, { extractor, file: snapshotOf(entry) }), (value) => ({
                entry,
                value,
              })),
            { concurrency: EXTRACT_CONCURRENCY },
          );
          for (const { entry, value } of extracted) {
            if (Option.isSome(value)) values.set(entry.id, value.value);
          }
          yield* save(
            fact,
            extracted.map(({ entry, value }) => newFact(format, entry, extractor.version, value)),
          );
          return values;
        }).pipe(Effect.scoped);

      const unprocessed = <A extends IdentifiedFile>(files: ReadonlyArray<A>) =>
        Effect.map(
          Effect.forEach(processedNames, (fact) =>
            Effect.map(store.ofFiles(fact, fileIdsOf(files)), (stored) => {
              const known = byFileId(stored);
              return (file: A) => isFresh(known.get(file.fileId), file, processors[fact].version);
            }),
          ),
          (checks) => files.filter((file) => !checks.every((isDone) => isDone(file))),
        );

      const saveProcessed = <F extends ProcessedName>(
        fact: F,
        file: IdentifiedFile,
        facts: Option.Option<ProcessedFacts>,
      ) =>
        save(fact, [
          newFact(
            processedFormat(fact),
            file,
            processors[fact].version,
            Option.map(facts, (found) => found[fact]),
          ),
        ]);

      const processing = yield* RcMap.make({
        lookup: Effect.fnUntraced(function* ({ driver, file }: Processing) {
          if ((yield* unprocessed([file])).length === 0) return;
          const facts = Option.map(yield* driver.sample(file), processSample);
          yield* Effect.forEach(processedNames, (fact) => saveProcessed(fact, file, facts), {
            discard: true,
          });
        }),
      });

      const probe = <F extends keyof ProbedFacts>(
        fact: F,
        driver: SourceDriver,
        entries: ReadonlyArray<IdentifiedEntry>,
        directory?: EntryRef,
      ) =>
        Effect.gen(function* () {
          const extractor = driver.extractors[fact];
          const accepted = entries.filter(extractor.accepts);
          if (accepted.length === 0) return new Map<EntryId, ProbedFacts[F]>();
          const stored = yield* directory
            ? store.inDirectory({ source: directory.source, fact }, directory.id)
            : store.ofFiles(fact, fileIdsOf(accepted));
          return yield* resolve(fact, probedFormat(fact), extractor, extractions[fact], accepted, stored);
        });

      return Catalog.of({
        probe,
        entry: (fact, driver, entry) =>
          Effect.map(probe(fact, driver, [entry]), (values) => Option.fromNullishOr(values.get(entry.id))),
        probed: (fact, driver, entries) =>
          Effect.map(
            store.ofFiles(fact, fileIdsOf(entries)),
            (stored) =>
              readStored(probedFormat(fact), driver.extractors[fact].version, entries, stored).values,
          ),
        processed: (fact, entries) =>
          Effect.map(
            store.ofFiles(fact, fileIdsOf(entries)),
            (stored) => readStored(processedFormat(fact), processors[fact].version, entries, stored).values,
          ),
        process: (driver, entries, concurrency) =>
          Stream.unwrap(
            Effect.map(unprocessed(entries), (pending) =>
              Stream.fromIterable(pending).pipe(
                Stream.mapEffect(
                  (entry) =>
                    RcMap.get(processing, { driver, file: snapshotOf(entry) }).pipe(
                      Effect.scoped,
                      Effect.as(entry),
                      Effect.option,
                    ),
                  { concurrency },
                ),
                Stream.filter(Option.isSome),
                Stream.map((processed) => processed.value),
                Stream.groupedWithin(BATCH_SIZE, BATCH_WINDOW),
              ),
            ),
          ),
        versionOf: (driver) =>
          [...Object.values(driver.extractors), ...Object.values(processors)].reduce(
            (total, { version }) => total + version,
            0,
          ),
        changes: Stream.fromPubSub(saved),
      });
    }),
  );
}
