import {
  type EntryRef,
  type FileDetails,
  type FileError,
  type FileSource,
  type FileVersion,
  type Rendition,
  type ProjectId,
  type SourceError,
  type SourceId,
  type SourceKey,
  VersionConflict,
  type WriteError,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option, RcMap, Semaphore } from "effect";
import { EntryIndex } from "./entry-index.ts";
import { Catalog } from "./catalog.ts";
import { probedFormats, processedFormats } from "./facts.ts";
import { AuditLog, CurrentActor, FileTokens, Renditions, type SourceEntry, versionOf } from "./ports.ts";
import { type MountedEntry, Projects } from "./projects.ts";

interface FileIdentity {
  readonly source: SourceId;
  readonly key: SourceKey;
}

export interface OpenedFile {
  readonly entry: SourceEntry;
  readonly read: (limit: number) => Effect.Effect<Uint8Array, SourceError>;
  readonly rendition: (size: number) => Effect.Effect<Option.Option<Rendition>>;
}

export class Files extends Context.Service<
  Files,
  {
    readonly source: (projectId: ProjectId, file: EntryRef) => Effect.Effect<FileSource, FileError>;
    readonly details: (projectId: ProjectId, file: EntryRef) => Effect.Effect<FileDetails, FileError>;
    readonly open: (projectId: ProjectId, file: EntryRef) => Effect.Effect<OpenedFile, FileError>;
    readonly write: (
      projectId: ProjectId,
      file: EntryRef,
      content: Uint8Array,
      base: FileVersion,
    ) => Effect.Effect<FileVersion, WriteError, CurrentActor>;
  }
>()("@starlight/core/Files") {
  static readonly layer = Layer.effect(Files)(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const tokens = yield* FileTokens;
      const catalog = yield* Catalog;
      const index = yield* EntryIndex;
      const audit = yield* AuditLog;
      const renditions = yield* Renditions;
      const locks = yield* RcMap.make({ lookup: (_file: FileIdentity) => Semaphore.make(1) });

      const oneAtATime = <A, E, R>(file: FileIdentity, writing: Effect.Effect<A, E, R>) =>
        Effect.scoped(
          Effect.flatMap(RcMap.get(locks, file), (lock) => lock.withPermit(Effect.uninterruptible(writing))),
        );

      const bind = Effect.fnUntraced(function* ({ mount, driver, ref: file, entry }: MountedEntry) {
        const folder = { source: file.source, id: driver.parent(file.id) };
        const [identified] = yield* index.bind({ mount, driver, directory: folder }, [entry]);
        if (!identified) return yield* Effect.die(new Error(`No identity bound for ${file.id}`));
        return { driver, file, entry: identified };
      });

      const identify = (projectId: ProjectId, requested: EntryRef) =>
        Effect.flatMap(projects.locateFile(projectId, requested), bind);

      return Files.of({
        source: Effect.fn("Files.source")(function* (projectId, requested) {
          const { driver, file, entry } = yield* identify(projectId, requested);
          const dimensions = yield* catalog.entry("dimensions", driver, entry);
          return {
            token: tokens.issue(file, entry),
            version: versionOf(entry),
            dimensions: Option.getOrNull(dimensions),
          };
        }),
        details: Effect.fn("Files.details")(function* (projectId, requested) {
          const { driver, entry } = yield* identify(projectId, requested);
          const [dimensions, duration, palette, traits] = yield* Effect.all([
            catalog.entry("dimensions", driver, entry),
            catalog.entry("duration", driver, entry),
            catalog.processedEntry("palette", entry),
            catalog.processedEntry("traits", entry),
          ]);
          return {
            fileId: entry.fileId,
            dimensions: Option.getOrNull(dimensions),
            palette: Option.getOrElse(palette, () => []),
            properties: [
              ...Option.toArray(duration).flatMap(probedFormats.duration.propertiesOf),
              ...Option.toArray(traits).flatMap(processedFormats.traits.propertiesOf),
            ],
          };
        }),
        open: Effect.fn("Files.open")(function* (projectId, requested) {
          const located = yield* projects.locateFile(projectId, requested);
          const { driver, ref: file, entry } = located;
          const token = yield* Effect.cached(
            Effect.map(bind(located), (bound) => tokens.issue(file, bound.entry)),
          );
          return {
            entry,
            read: (limit) => driver.read(file.id, Math.min(limit, entry.size)),
            rendition: (size) => Effect.flatMap(token, (issued) => renditions.read(issued, size)),
          };
        }),
        write: Effect.fn("Files.write")(function* (projectId, requested, content, base) {
          const { driver, ref: file, entry } = yield* projects.locateFile(projectId, requested);
          const written = yield* oneAtATime(
            { source: file.source, key: entry.key },
            driver.stat(file.id).pipe(
              Effect.filterOrFail(
                (current) => versionOf(current) === base,
                () => new VersionConflict({ entry: requested }),
              ),
              Effect.andThen(driver.write(file.id, content)),
            ),
          );
          yield* audit.record({
            actor: yield* CurrentActor,
            action: "WriteFile",
            target: JSON.stringify(file),
          });
          return versionOf(written);
        }),
      });
    }),
  );
}
