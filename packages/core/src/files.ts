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
import { Context, Effect, Layer, Option } from "effect";
import { EntryIndex } from "./entry-index.ts";
import { Catalog } from "./catalog.ts";
import { probedFormats, processedFormats } from "./facts.ts";
import { makeKeyedLimit } from "./keyed-limit.ts";
import { AuditLog, CurrentActor, FileTokens, Renditions, type SourceEntry, versionOf } from "./ports.ts";
import { Projects, type ResolvedEntry } from "./projects.ts";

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
      const exclusively = yield* makeKeyedLimit<FileIdentity>(1);

      const oneAtATime = <A, E, R>({ ref, entry }: ResolvedEntry, use: Effect.Effect<A, E, R>) =>
        exclusively({ source: ref.source, key: entry.key }, use);

      const bind = Effect.fnUntraced(function* ({ project, driver, ref: file, entry }: ResolvedEntry) {
        const folder = { source: file.source, id: driver.parent(file.id) };
        const [identified] = yield* index.bind({ project, driver, directory: folder }, [entry]);
        if (!identified) return yield* Effect.die(new Error(`No identity bound for ${file.id}`));
        return { driver, file, entry: identified };
      });

      const identify = Effect.fnUntraced(function* (projectId: ProjectId, requested: EntryRef) {
        const located = yield* projects.locateFile(projectId, requested);
        const entry = yield* oneAtATime(located, located.driver.stat(located.ref.id));
        return yield* bind({ ...located, entry });
      });

      return Files.of({
        source: Effect.fn("Files.source")(function* (projectId, requested) {
          const { driver, file, entry } = yield* identify(projectId, requested);
          const dimensions = yield* catalog.entry("dimensions", driver, entry);
          return {
            fileId: entry.fileId,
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
            catalog.processed("palette", [entry]),
            catalog.processed("traits", [entry]),
          ]);
          return {
            fileId: entry.fileId,
            palette: palette.get(entry.id) ?? [],
            properties: [
              ...Option.toArray(dimensions).flatMap(probedFormats.dimensions.propertiesOf),
              ...Option.toArray(duration).flatMap(probedFormats.duration.propertiesOf),
              ...processedFormats.traits.propertiesOf(traits.get(entry.id) ?? []),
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
            read: (limit) => oneAtATime(located, driver.read(file.id, limit)),
            rendition: (size) => Effect.flatMap(token, (issued) => renditions.read(issued, size)),
          };
        }),
        write: Effect.fn("Files.write")(function* (projectId, requested, content, base) {
          const located = yield* projects.locateFile(projectId, requested);
          const { driver, ref: file } = located;
          const actor = yield* CurrentActor;
          const written = yield* oneAtATime(
            located,
            driver.stat(file.id).pipe(
              Effect.filterOrFail(
                (current) => versionOf(current) === base,
                () => new VersionConflict({ entry: requested }),
              ),
              Effect.andThen(driver.write(file.id, content)),
              Effect.tap(audit.record({ actor, action: "WriteFile", target: JSON.stringify(file) })),
              Effect.uninterruptible,
            ),
          );
          return versionOf(written);
        }),
      });
    }),
  );
}
