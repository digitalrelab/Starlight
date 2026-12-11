import {
  compareNames,
  type CreatableKind,
  type DirectoryError,
  type Entry,
  type EntryChange,
  type EntryRef,
  type EntryId,
  type EntryIdentity,
  type ImportError,
  type ImportEvent,
  InvalidMove,
  InvalidName,
  isValidEntryName,
  type Listing,
  type MoveError,
  type MoveOutcome,
  type NamingError,
  NotAFile,
  type PasteOutcome,
  type ProjectId,
  type ProjectNotFound,
  type SourceKey,
  type SourceUnavailable,
  type TrashOutcome,
} from "@starlight/contracts";
import { Context, type Duration, Effect, Layer, Option, Queue, Stream } from "effect";
import { addCopy, addFile } from "./add-file.ts";
import { Catalog } from "./catalog.ts";
import { toEntry } from "./entry.ts";
import { EntryIndex } from "./entry-index.ts";
import { Favorites } from "./favorites.ts";
import { Links } from "./links.ts";
import { NotesFolders } from "./notes-folders.ts";
import { AuditLog, CurrentActor, type SourceChange, type SourceDriver, type SourceEntry } from "./ports.ts";
import { type LocatedDirectory, Projects, trailTo } from "./projects.ts";
import { coalesceChanges, SourceWatch } from "./source-watch.ts";

const MAX_CHANGED_DIRECTORIES = 1024;
const CHANGE_WINDOW: Duration.Input = "150 millis";
const SETTLE: Duration.Input = "500 millis";

const byKindThenName = (a: Entry, b: Entry) => {
  const aDir = a.kind === "directory" ? 0 : 1;
  const bDir = b.kind === "directory" ? 0 : 1;
  return aDir - bDir || compareNames(a.name, b.name);
};

const resync: EntryChange = { _tag: "Resync" };
const indexed: EntryChange = { _tag: "Indexed" };
const cataloged: EntryChange = { _tag: "Cataloged" };

const toChange =
  ({ source }: EntryRef) =>
  (change: SourceChange): EntryChange =>
    change._tag === "Resync" || change.directories.length > MAX_CHANGED_DIRECTORIES
      ? resync
      : {
          _tag: "Changed",
          directories: change.directories.map((id) => ({ source, id })),
        };

export class Entries extends Context.Service<
  Entries,
  {
    readonly list: (
      projectId: ProjectId,
      directory: EntryRef | null,
    ) => Effect.Effect<Listing, DirectoryError>;
    readonly create: (
      projectId: ProjectId,
      directory: EntryRef,
      name: string,
      kind: CreatableKind,
    ) => Effect.Effect<EntryRef, NamingError, CurrentActor>;
    readonly addFile: (
      projectId: ProjectId,
      directory: EntryRef,
      name: string,
      content: Uint8Array,
    ) => Effect.Effect<EntryRef, NamingError, CurrentActor>;
    readonly importFile: (
      projectId: ProjectId,
      directory: EntryRef,
      file: EntryId,
    ) => Stream.Stream<ImportEvent, ImportError, CurrentActor>;
    readonly importInto: (
      projectId: ProjectId,
      destination: LocatedDirectory,
      file: EntryRef,
      report: (copied: number) => void,
    ) => Effect.Effect<EntryRef, ImportError, CurrentActor>;
    readonly paste: (
      projectId: ProjectId,
      directory: EntryRef,
      entries: ReadonlyArray<EntryRef>,
    ) => Effect.Effect<PasteOutcome, DirectoryError, CurrentActor>;
    readonly rename: (
      projectId: ProjectId,
      entry: EntryRef,
      sourceKey: SourceKey,
      name: string,
    ) => Effect.Effect<EntryRef, NamingError, CurrentActor>;
    readonly move: (
      projectId: ProjectId,
      directory: EntryRef,
      entries: ReadonlyArray<EntryIdentity>,
      into: EntryRef,
    ) => Effect.Effect<MoveOutcome, MoveError, CurrentActor>;
    readonly trash: (
      projectId: ProjectId,
      directory: EntryRef,
      entries: ReadonlyArray<EntryIdentity>,
    ) => Effect.Effect<TrashOutcome, NamingError, CurrentActor>;
    readonly watch: (projectId: ProjectId) => Stream.Stream<EntryChange, ProjectNotFound | SourceUnavailable>;
  }
>()("@starlight/core/Entries") {
  static readonly layer = Layer.effect(Entries)(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const index = yield* EntryIndex;
      const catalog = yield* Catalog;
      const favorites = yield* Favorites;
      const links = yield* Links;
      const notesFolders = yield* NotesFolders;
      const audit = yield* AuditLog;
      const sourceWatch = yield* SourceWatch;

      const listProjectFolder = Effect.fn("Entries.listProjectFolder")(function* (projectId: ProjectId) {
        const { ref, name } = (yield* projects.get(projectId)).folder;
        const entry = yield* projects.driverFor(ref.source).pipe(
          Effect.flatMap((driver) => driver.stat(ref.id)),
          Effect.map((found) => toEntry(ref.source, { ...found, name }, null)),
          Effect.option,
        );
        return { trail: [], entries: Option.toArray(entry) };
      });

      const copyInto = Effect.fnUntraced(function* (
        destination: LocatedDirectory,
        from: EntryRef,
        entry: SourceEntry,
        action: string,
        report: (copied: number) => void,
      ) {
        const ref = yield* addCopy(destination, entry, report);
        yield* audit.record({
          actor: yield* CurrentActor,
          action,
          target: JSON.stringify({ from, to: ref }),
        });
        return ref;
      });

      const importInto = Effect.fn("Entries.importInto")(
        (
          projectId: ProjectId,
          destination: LocatedDirectory,
          file: EntryRef,
          report: (copied: number) => void,
        ) =>
          projects.locateFile(projectId, file).pipe(
            Effect.map(({ ref }) => ref),
            Effect.catchTag("OutsideProject", () =>
              Effect.gen(function* () {
                const entry = yield* destination.driver.stat(file.id);
                if (entry.kind !== "file") return yield* new NotAFile({ entry: file });
                return yield* copyInto(destination, file, entry, "ImportFile", report);
              }),
            ),
          ),
      );

      const locateEntries = Effect.fnUntraced(function* (
        projectId: ProjectId,
        requested: EntryRef,
        entries: ReadonlyArray<EntryIdentity>,
      ) {
        const invalid = entries.find(({ name }) => !isValidEntryName(name));
        if (invalid) return yield* new InvalidName({ name: invalid.name });
        const { driver, directory } = yield* projects.locateDirectory(projectId, requested);
        const located = entries.map(({ name, sourceKey }) => ({
          name,
          sourceKey,
          ref: { source: directory.source, id: driver.resolve(directory.id, name) },
        }));
        return { driver, located };
      });

      const relocate = Effect.fnUntraced(function* (
        driver: SourceDriver,
        from: EntryRef,
        sourceKey: SourceKey,
        target: EntryId,
        action: string,
      ) {
        const moved = yield* driver.move(from.id, sourceKey, target);
        const to = { source: from.source, id: moved.id };
        yield* links.follow({ from, to });
        yield* audit.record({ actor: yield* CurrentActor, action, target: JSON.stringify({ from, to }) });
        yield* favorites.relocate(driver, from, to);
        yield* notesFolders.relocate(driver, from, to);
        return moved;
      }, Effect.uninterruptible);

      const indexMoved = (into: LocatedDirectory, moved: ReadonlyArray<SourceEntry>) =>
        index.bind(
          into,
          moved
            .filter(({ kind }) => kind === "file")
            .map((entry) => ({ ...entry, id: into.driver.resolve(into.directory.id, entry.name) })),
        );

      return Entries.of({
        list: Effect.fn("Entries.list")(function* (projectId, requested) {
          if (!requested) return yield* listProjectFolder(projectId);
          const located = yield* projects.locateDirectory(projectId, requested);
          const { project, driver, directory } = located;
          const children = yield* driver.list(directory.id);
          const files = yield* index.bind(
            located,
            children.filter((child) => child.kind === "file"),
          );
          const fileIds = new Map(files.map((file) => [file.id, file.fileId]));
          return {
            trail: trailTo(project.folder, driver, directory),
            entries: children
              .map((child) => toEntry(directory.source, child, fileIds.get(child.id) ?? null))
              .sort(byKindThenName),
          };
        }),

        create: Effect.fn("Entries.create")(function* (projectId, requested, name, kind) {
          if (!isValidEntryName(name)) return yield* new InvalidName({ name });
          const { driver, directory } = yield* projects.locateDirectory(projectId, requested);
          const created = yield* driver.create(directory.id, name, kind);
          const ref = { source: directory.source, id: created.id };
          yield* audit.record({
            actor: yield* CurrentActor,
            action: kind === "file" ? "CreateFile" : "CreateDirectory",
            target: JSON.stringify(ref),
          });
          return ref;
        }),

        addFile: Effect.fn("Entries.addFile")(function* (projectId, requested, name, content) {
          if (!isValidEntryName(name)) return yield* new InvalidName({ name });
          const destination = yield* projects.locateDirectory(projectId, requested);
          const ref = yield* addFile(destination, name, content);
          yield* audit.record({ actor: yield* CurrentActor, action: "AddFile", target: JSON.stringify(ref) });
          return ref;
        }),

        importInto,

        importFile: (projectId, requested, id) =>
          Stream.callback<ImportEvent, ImportError, CurrentActor>((events) =>
            Effect.gen(function* () {
              const destination = yield* projects.locateDirectory(projectId, requested);
              const { driver, directory } = destination;
              const file = { source: directory.source, id: yield* driver.canonicalize(id) };
              const report = (copied: number) => Queue.offerUnsafe(events, { _tag: "Copying", copied });
              const imported = yield* importInto(projectId, destination, file, report);
              yield* Queue.offer(events, {
                _tag: "Imported",
                path: driver.relative(directory.id, imported.id),
              });
              yield* Queue.end(events);
            }),
          ),

        paste: Effect.fn("Entries.paste")(function* (projectId, requested, entries) {
          const destination = yield* projects.locateDirectory(projectId, requested);
          const [pasted, failed] = yield* Effect.partition(entries, (from) =>
            destination.driver
              .stat(from.id)
              .pipe(Effect.flatMap((entry) => copyInto(destination, from, entry, "PasteEntry", () => {}))),
          );
          return { pasted, failed };
        }),

        rename: Effect.fn("Entries.rename")(function* (projectId, requested, sourceKey, name) {
          if (!isValidEntryName(name)) return yield* new InvalidName({ name });
          const driver = yield* projects.driverFor(requested.source);
          const parent = yield* projects.locateDirectory(projectId, {
            source: requested.source,
            id: driver.parent(requested.id),
          });
          const target = driver.resolve(driver.parent(requested.id), name);
          const renamed = yield* index.exclusively(() =>
            relocate(driver, requested, sourceKey, target, "RenameEntry").pipe(
              Effect.tap((entry) => indexMoved(parent, [entry])),
            ),
          );
          return { source: requested.source, id: renamed.id };
        }, links.betweenUpdates),

        move: Effect.fn("Entries.move")(function* (projectId, requested, entries, into) {
          const { driver, located } = yield* locateEntries(projectId, requested, entries);
          const destination = yield* projects.locateDirectory(projectId, into);
          const { directory } = destination;
          const blocked = located.find(
            ({ ref }) => ref.source !== directory.source || driver.contains(ref.id, directory.id),
          );
          if (blocked) return yield* new InvalidMove({ entry: blocked.ref, into });
          const [moved, failed] = yield* index.exclusively(() =>
            Effect.partition(located, ({ name, sourceKey, ref }) =>
              relocate(driver, ref, sourceKey, driver.resolve(directory.id, name), "MoveEntry"),
            ).pipe(Effect.tap(([relocated]) => indexMoved(destination, relocated))),
          );
          return { moved: moved.map(({ name, key }) => ({ name, sourceKey: key })), failed };
        }, links.betweenUpdates),

        trash: Effect.fn("Entries.trash")(function* (projectId, requested, entries) {
          const { driver, located } = yield* locateEntries(projectId, requested, entries);
          const actor = yield* CurrentActor;
          const trash = Effect.partition(located, ({ ref, sourceKey }) =>
            driver
              .trash(ref.id, sourceKey)
              .pipe(
                Effect.andThen(audit.record({ actor, action: "TrashEntry", target: JSON.stringify(ref) })),
                Effect.andThen(favorites.forget(driver, ref)),
                Effect.as(ref.id),
              ),
          );
          return yield* index.exclusively((forget) =>
            Effect.gen(function* () {
              const [trashed, failed] = yield* trash;
              return { trashedFiles: yield* forget(requested.source, trashed), failed };
            }),
          );
        }),

        watch: (projectId) =>
          projects.watch(projectId).pipe(
            Stream.map(({ folder }) => folder.ref),
            Stream.changes,
            Stream.switchMap((folder) =>
              Stream.mergeAll(
                [
                  index.changes.pipe(Stream.debounce(SETTLE), Stream.as(indexed)),
                  catalog.changes.pipe(Stream.debounce(SETTLE), Stream.as(cataloged)),
                  sourceWatch
                    .changes(folder)
                    .pipe(coalesceChanges(CHANGE_WINDOW), Stream.map(toChange(folder))),
                ],
                { concurrency: "unbounded" },
              ),
            ),
          ),
      });
    }),
  );
}
