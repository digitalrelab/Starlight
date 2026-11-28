import {
  type CreatableKind,
  type DirectoryError,
  type Entry,
  type EntryChange,
  type EntryRef,
  type EntryId,
  type FileId,
  InvalidMove,
  InvalidName,
  type Listing,
  type Mount,
  type MoveError,
  type MoveOutcome,
  type NamingError,
  type ProjectId,
  type ProjectNotFound,
  type SourceError,
  type SourceId,
  type SourceUnavailable,
} from "@starlight/contracts";
import { Array as Arr, Context, Effect, Layer, Stream } from "effect";
import { EntryIndex } from "./entry-index.ts";
import { AuditLog, CurrentActor, type SourceChange, type SourceDriver, type SourceEntry } from "./ports.ts";
import { Projects } from "./projects.ts";
import { SourceWatch } from "./source-watch.ts";

const MAX_CHANGED_DIRECTORIES = 1024;

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

const byKindThenName = (a: Entry, b: Entry) => {
  const aDir = a.kind === "directory" ? 0 : 1;
  const bDir = b.kind === "directory" ? 0 : 1;
  return aDir - bDir || collator.compare(a.name, b.name);
};

const toEntry = (
  source: SourceId,
  { id, key: _key, createdAt: _createdAt, ...entry }: SourceEntry,
  fileId: FileId | null,
): Entry => ({
  ...entry,
  ref: { source, id },
  fileId,
});

const isValidName = (name: string) =>
  name.trim() !== "" && name !== "." && name !== ".." && !/[/\\\0]/.test(name);

const resync: EntryChange = { _tag: "Resync" };

const sameMounts = (a: ReadonlyArray<Mount>, b: ReadonlyArray<Mount>) =>
  a.length === b.length &&
  a.every(
    (mount, index) => mount.root.source === b[index]?.root.source && mount.root.id === b[index]?.root.id,
  );

const toChange =
  (mount: Mount) =>
  (change: SourceChange): EntryChange =>
    change._tag === "Resync" || change.directories.length > MAX_CHANGED_DIRECTORIES
      ? resync
      : {
          _tag: "Changed",
          directories: change.directories.map((id) => ({ source: mount.root.source, id })),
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
    readonly rename: (
      projectId: ProjectId,
      entry: EntryRef,
      name: string,
    ) => Effect.Effect<EntryRef, NamingError, CurrentActor>;
    readonly move: (
      projectId: ProjectId,
      directory: EntryRef,
      names: ReadonlyArray<string>,
      into: EntryRef,
    ) => Effect.Effect<MoveOutcome, MoveError, CurrentActor>;
    readonly trash: (
      projectId: ProjectId,
      directory: EntryRef,
      names: ReadonlyArray<string>,
    ) => Effect.Effect<void, NamingError, CurrentActor>;
    readonly watch: (
      projectId: ProjectId,
    ) => Stream.Stream<EntryChange, ProjectNotFound | SourceUnavailable | SourceError>;
  }
>()("@starlight/core/Entries") {
  static readonly layer = Layer.effect(Entries)(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const index = yield* EntryIndex;
      const audit = yield* AuditLog;
      const sourceWatch = yield* SourceWatch;

      const listMounts = Effect.fn("Entries.listMounts")(function* (projectId: ProjectId) {
        const { mounts } = yield* projects.get(projectId);
        const entries = yield* Effect.forEach(mounts, (mount) =>
          projects.driverFor(mount.root.source).pipe(
            Effect.flatMap((driver) => driver.stat(mount.root.id)),
            Effect.map((entry) => toEntry(mount.root.source, { ...entry, name: mount.name }, null)),
            Effect.option,
          ),
        );
        return { trail: [], entries: Arr.getSomes(entries) };
      });

      const locateNamed = Effect.fnUntraced(function* (
        projectId: ProjectId,
        requested: EntryRef,
        names: ReadonlyArray<string>,
      ) {
        const invalid = names.find((name) => !isValidName(name));
        if (invalid !== undefined) return yield* new InvalidName({ name: invalid });
        const { driver, directory } = yield* projects.locateDirectory(projectId, requested);
        const entries = names.map((name) => ({
          name,
          ref: { source: directory.source, id: driver.resolve(directory.id, name) },
        }));
        return { driver, entries };
      });

      const relocate = Effect.fnUntraced(function* (
        driver: SourceDriver,
        from: EntryRef,
        target: EntryId,
        action: string,
      ) {
        const { id } = yield* driver.move(from.id, target);
        const to = { source: from.source, id };
        yield* audit.record({ actor: yield* CurrentActor, action, target: JSON.stringify({ from, to }) });
        return to;
      });

      return Entries.of({
        list: Effect.fn("Entries.list")(function* (projectId, requested) {
          if (!requested) return yield* listMounts(projectId);
          const located = yield* projects.locateDirectory(projectId, requested);
          const { mount, driver, directory } = located;
          const children = yield* driver.list(directory.id);
          const files = yield* index.bind(
            located,
            children.filter((child) => child.kind === "file"),
          );
          const fileIds = new Map(files.map((file) => [file.id, file.fileId]));
          const below = driver
            .trail(mount.root.id, directory.id)
            .map(({ id, name }) => ({ ref: { source: directory.source, id }, name }));
          return {
            trail: [{ ref: mount.root, name: mount.name }, ...below],
            entries: children
              .map((child) => toEntry(directory.source, child, fileIds.get(child.id) ?? null))
              .sort(byKindThenName),
          };
        }),

        create: Effect.fn("Entries.create")(function* (projectId, requested, name, kind) {
          if (!isValidName(name)) return yield* new InvalidName({ name });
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

        rename: Effect.fn("Entries.rename")(function* (projectId, requested, name) {
          if (!isValidName(name)) return yield* new InvalidName({ name });
          const driver = yield* projects.driverFor(requested.source);
          yield* projects.locateDirectory(projectId, {
            source: requested.source,
            id: driver.parent(requested.id),
          });
          const target = driver.resolve(driver.parent(requested.id), name);
          return yield* relocate(driver, requested, target, "RenameEntry");
        }),

        move: Effect.fn("Entries.move")(function* (projectId, requested, names, into) {
          const { driver, entries } = yield* locateNamed(projectId, requested, names);
          const { directory } = yield* projects.locateDirectory(projectId, into);
          const blocked = entries.find(
            ({ ref }) => ref.source !== directory.source || driver.contains(ref.id, directory.id),
          );
          if (blocked) return yield* new InvalidMove({ entry: blocked.ref, into });
          const [moved, failed] = yield* Effect.partition(entries, ({ name, ref }) =>
            relocate(driver, ref, driver.resolve(directory.id, name), "MoveEntry").pipe(Effect.as(name)),
          );
          return { moved, failed };
        }),

        trash: Effect.fn("Entries.trash")(function* (projectId, requested, names) {
          const { driver, entries } = yield* locateNamed(projectId, requested, names);
          const actor = yield* CurrentActor;
          yield* Effect.forEach(
            entries,
            ({ ref }) =>
              driver
                .trash(ref.id)
                .pipe(
                  Effect.andThen(audit.record({ actor, action: "TrashEntry", target: JSON.stringify(ref) })),
                ),
            { discard: true },
          );
        }),

        watch: (projectId) =>
          projects.watch(projectId).pipe(
            Stream.map(({ mounts }) => mounts),
            Stream.changesWith(sameMounts),
            Stream.switchMap((mounts) =>
              Stream.mergeAll(
                mounts.map((mount) => sourceWatch.changes(mount.root).pipe(Stream.map(toChange(mount)))),
                { concurrency: "unbounded" },
              ),
            ),
          ),
      });
    }),
  );
}
