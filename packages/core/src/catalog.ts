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

export interface Processed {
  readonly entry: IdentifiedEntry;
  readonly facts: ProcessedFacts | null;
}

interface Extraction<A> {
  readonly extractor: Extractor<A>;
  readonly file: FileSnapshot;
}

type Extractions<A> = RcMap.RcMap<Extraction<A>, Option.Option<A>>;

const makeExtractions = <A>() =>
  RcMap.make({ lookup: ({ extractor, file }: Extraction<A>) => extractor.extract(file) });

const snapshotOf = ({ id, key, kind, size, modifiedAt }: FileSnapshot): FileSnapshot => ({
  id,
  key,
  kind,
  size,
  modifiedAt,
});

const isFresh = (stored: StoredFact, entry: IdentifiedEntry, version: number) =>
  stored.size === entry.size && stored.modifiedAt === entry.modifiedAt && stored.version === version;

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
    if (!found || !isFresh(found, entry, version)) stale.push(entry);
    else if (found.value !== null) {
      const decoded = format.decode(found.value);
      if (Option.isSome(decoded)) values.set(entry.id, decoded.value);
      else stale.push(entry);
    }
  }
  return { values, stale };
};

const fileIdsOf = (entries: ReadonlyArray<IdentifiedEntry>) => entries.map(({ fileId }) => fileId);

const newFact = <A>(
  { encode, propertiesOf }: FactFormat<A>,
  entry: IdentifiedEntry,
  version: number,
  value: Option.Option<A>,
): NewFact => ({
  fileId: entry.fileId,
  size: entry.size,
  modifiedAt: entry.modifiedAt,
  version,
  value: Option.getOrNull(Option.map(value, encode)),
  properties: Option.toArray(value).flatMap(propertiesOf),
});

export class Catalog extends Context.Service<
  Catalog,
  {
    readonly directory: <F extends keyof ProbedFacts>(
      fact: F,
      driver: SourceDriver,
      directory: EntryRef,
      entries: ReadonlyArray<IdentifiedEntry>,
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
      directory: EntryRef,
      entries: ReadonlyArray<IdentifiedEntry>,
      concurrency: number,
    ) => Stream.Stream<ReadonlyArray<Processed>>;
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

      const saveProcessed = <F extends ProcessedName>(fact: F, batch: ReadonlyArray<Processed>) => {
        const format = processedFormat(fact);
        const { version } = processors[fact];
        return save(
          fact,
          batch.map(({ entry, facts }) =>
            newFact(format, entry, version, facts === null ? Option.none() : Option.some(facts[fact])),
          ),
        );
      };

      return Catalog.of({
        directory: (fact, driver, directory, entries) =>
          Effect.gen(function* () {
            const extractor = driver.extractors[fact];
            const stored = yield* store.inDirectory({ source: directory.source, fact }, directory.id);
            return yield* resolve(
              fact,
              probedFormat(fact),
              extractor,
              extractions[fact],
              entries.filter(extractor.accepts),
              stored,
            );
          }),
        entry: (fact, driver, entry) =>
          Effect.gen(function* () {
            const extractor = driver.extractors[fact];
            if (!extractor.accepts(entry)) return Option.none();
            const stored = yield* store.ofFiles(fact, [entry.fileId]);
            const values = yield* resolve(
              fact,
              probedFormat(fact),
              extractor,
              extractions[fact],
              [entry],
              stored,
            );
            return Option.fromNullishOr(values.get(entry.id));
          }),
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
        process: (driver, directory, entries, concurrency) =>
          Stream.unwrap(
            Effect.gen(function* () {
              const known = new Map<ProcessedName, ReadonlyMap<FileId, StoredFact>>();
              for (const fact of processedNames) {
                known.set(
                  fact,
                  byFileId(yield* store.inDirectory({ source: directory.source, fact }, directory.id)),
                );
              }
              const pending = entries.filter((entry) =>
                processedNames.some((fact) => {
                  const found = known.get(fact)?.get(entry.fileId);
                  return !found || !isFresh(found, entry, processors[fact].version);
                }),
              );
              return Stream.fromIterable(pending).pipe(
                Stream.mapEffect(
                  (entry) =>
                    driver.sample(entry).pipe(
                      Effect.map((sample): Processed => ({
                        entry,
                        facts: Option.getOrNull(Option.map(sample, processSample)),
                      })),
                      Effect.option,
                    ),
                  { concurrency },
                ),
                Stream.filter(Option.isSome),
                Stream.map((processed) => processed.value),
                Stream.groupedWithin(BATCH_SIZE, BATCH_WINDOW),
                Stream.mapEffect((batch) =>
                  Effect.as(
                    Effect.forEach(processedNames, (fact) => saveProcessed(fact, batch), { discard: true }),
                    batch,
                  ),
                ),
              );
            }),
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
