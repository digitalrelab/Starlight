import {
  type EntryRef,
  type FileDetails,
  type FileError,
  type FileSource,
  type FileVersion,
  mediaTypeOf,
  type Rendition,
  type ProjectId,
  type SourceError,
  VersionConflict,
  type WriteError,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option } from "effect";
import { EntryIndex } from "./entry-index.ts";
import { Catalog } from "./catalog.ts";
import { AuditLog, CurrentActor, FileTokens, Renditions, type SourceEntry, versionOf } from "./ports.ts";
import { type LocatedEntry, Projects } from "./projects.ts";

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

      const bind = Effect.fnUntraced(function* ({ mount, driver, ref: file, entry }: LocatedEntry) {
        const folder = { source: file.source, id: driver.parent(file.id) };
        const [identified] = yield* index.bind({ mount, driver, directory: folder }, [entry]);
        if (!identified) return yield* Effect.die(new Error(`No identity bound for ${file.id}`));
        return { driver, file, folder, entry: identified };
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
          const { driver, folder, entry } = yield* identify(projectId, requested);
          const [parent, dimensions, duration, palette, traits] = yield* Effect.all([
            driver.stat(folder.id),
            catalog.entry("dimensions", driver, entry),
            catalog.entry("duration", driver, entry),
            catalog.processedEntry("palette", entry),
            catalog.processedEntry("traits", entry),
          ]);
          return {
            fileId: entry.fileId,
            folderName: parent.name,
            size: entry.size,
            createdAt: entry.createdAt,
            modifiedAt: entry.modifiedAt,
            mediaType: mediaTypeOf(entry.name) ?? null,
            dimensions: Option.getOrNull(dimensions),
            duration: Option.getOrNull(duration),
            palette: Option.getOrElse(palette, () => []),
            properties: Option.getOrElse(traits, () => []),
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
          if (versionOf(entry) !== base) return yield* new VersionConflict({ entry: requested });
          const written = yield* driver.write(file.id, content);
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
