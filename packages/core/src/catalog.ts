import type { EntryId, EntryRef, FileId } from "@starlight/contracts";
import { Context, type Duration, Effect, Layer, Option, Schema, Stream } from "effect";
import { type FactFormat, probedFormats, processedFormats } from "./facts.ts";
import {
  type IdentifiedEntry,
  type Extractor,
  type FactName,
  FactStore,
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

const isFresh = (stored: StoredFact, entry: IdentifiedEntry, version: number) =>
  stored.size === entry.size && stored.modifiedAt === entry.modifiedAt && stored.version === version;

const freshValue = <F extends ProcessedName>(
  fact: F,
  entry: IdentifiedEntry,
  found: StoredFact | undefined,
): Option.Option<ProcessedFacts[F]> =>
  !found || found.value === null || !isFresh(found, entry, processors[fact].version)
    ? Option.none()
    : Schema.decodeOption(processedFormat(fact).codec)(found.value);

const byFileId = (stored: ReadonlyArray<StoredFact>) =>
  new Map<FileId, StoredFact>(stored.map((fact) => [fact.fileId, fact]));

const newFact = <A>(
  { codec, propertiesOf }: FactFormat<A>,
  entry: IdentifiedEntry,
  version: number,
  value: Option.Option<A>,
): NewFact => ({
  fileId: entry.fileId,
  size: entry.size,
  modifiedAt: entry.modifiedAt,
  version,
  value: Option.getOrNull(Option.map(value, Schema.encodeSync(codec))),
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
    readonly processed: <F extends ProcessedName>(
      fact: F,
      directory: EntryRef,
      entries: ReadonlyArray<IdentifiedEntry>,
    ) => Effect.Effect<ReadonlyMap<EntryId, ProcessedFacts[F]>>;
    readonly processedEntry: <F extends ProcessedName>(
      fact: F,
      entry: IdentifiedEntry,
    ) => Effect.Effect<Option.Option<ProcessedFacts[F]>>;
    readonly process: (
      driver: SourceDriver,
      directory: EntryRef,
      entries: ReadonlyArray<IdentifiedEntry>,
      concurrency: number,
    ) => Stream.Stream<ReadonlyArray<Processed>>;
    readonly versionOf: (driver: SourceDriver) => number;
  }
>()("@starlight/core/Catalog") {
  static readonly layer = Layer.effect(Catalog)(
    Effect.gen(function* () {
      const store = yield* FactStore;

      const resolve = <A>(
        fact: FactName,
        format: FactFormat<A>,
        extractor: Extractor<A>,
        entries: ReadonlyArray<IdentifiedEntry>,
        stored: ReadonlyMap<FileId, StoredFact>,
      ) =>
        Effect.gen(function* () {
          const decode = Schema.decodeOption(format.codec);
          const values = new Map<EntryId, A>();
          const stale: Array<IdentifiedEntry> = [];
          for (const entry of entries) {
            const known = stored.get(entry.fileId);
            if (!known || !isFresh(known, entry, extractor.version)) stale.push(entry);
            else if (known.value !== null) {
              const decoded = decode(known.value);
              if (Option.isSome(decoded)) values.set(entry.id, decoded.value);
              else stale.push(entry);
            }
          }
          if (stale.length === 0) return values;
          const extracted = yield* Effect.forEach(
            stale,
            (entry) => Effect.map(extractor.extract(entry), (value) => ({ entry, value })),
            { concurrency: EXTRACT_CONCURRENCY },
          );
          for (const { entry, value } of extracted) {
            if (Option.isSome(value)) values.set(entry.id, value.value);
          }
          yield* store.save(
            fact,
            extracted.map(({ entry, value }) => newFact(format, entry, extractor.version, value)),
          );
          return values;
        });

      const saveProcessed = <F extends ProcessedName>(fact: F, batch: ReadonlyArray<Processed>) => {
        const format = processedFormat(fact);
        const { version } = processors[fact];
        return store.save(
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
              entries.filter(extractor.accepts),
              byFileId(stored),
            );
          }),
        entry: (fact, driver, entry) =>
          Effect.gen(function* () {
            const extractor = driver.extractors[fact];
            if (!extractor.accepts(entry)) return Option.none();
            const stored = yield* store.find(fact, entry.fileId);
            const values = yield* resolve(
              fact,
              probedFormat(fact),
              extractor,
              [entry],
              byFileId(Option.toArray(stored)),
            );
            return Option.fromNullishOr(values.get(entry.id));
          }),
        processed: (fact, directory, entries) =>
          Effect.gen(function* () {
            const known = byFileId(
              yield* store.inDirectory({ source: directory.source, fact }, directory.id),
            );
            const values = new Map<EntryId, ProcessedFacts[typeof fact]>();
            for (const entry of entries) {
              const value = freshValue(fact, entry, known.get(entry.fileId));
              if (Option.isSome(value)) values.set(entry.id, value.value);
            }
            return values;
          }),
        processedEntry: (fact, entry) =>
          Effect.map(store.find(fact, entry.fileId), (found) =>
            freshValue(fact, entry, Option.getOrUndefined(found)),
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
      });
    }),
  );
}
