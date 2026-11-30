import {
  DEFAULT_NOTES_FOLDER,
  type DirectoryError,
  type EntryRef,
  type NotesFolder,
  PathNotFound,
  type ProjectId,
  type ProjectNotFound,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option } from "effect";
import { DISK_TIMEOUT } from "./disk-timeout.ts";
import { AuditLog, CurrentActor, NotesFolderStore, type SourceDriver } from "./ports.ts";
import { contains, followMove, type LocatedDirectory, Projects, trailAbove } from "./projects.ts";

export class NotesFolders extends Context.Service<
  NotesFolders,
  {
    readonly get: (projectId: ProjectId) => Effect.Effect<NotesFolder | null, ProjectNotFound>;
    readonly set: (
      projectId: ProjectId,
      folder: EntryRef | null,
    ) => Effect.Effect<NotesFolder | null, DirectoryError, CurrentActor>;
    readonly prepare: (
      projectId: ProjectId,
    ) => Effect.Effect<LocatedDirectory, PathNotFound | DirectoryError, CurrentActor>;
    readonly relocate: (driver: SourceDriver, from: EntryRef, to: EntryRef) => Effect.Effect<void>;
  }
>()("@starlight/core/NotesFolders") {
  static readonly layer = Layer.effect(NotesFolders)(
    Effect.gen(function* () {
      const store = yield* NotesFolderStore;
      const projects = yield* Projects;
      const audit = yield* AuditLog;

      const get = Effect.fn("NotesFolders.get")(function* (projectId: ProjectId) {
        const project = yield* projects.get(projectId);
        const chosen = yield* store.find(projectId);
        if (Option.isNone(chosen)) return null;
        const ref = chosen.value;
        return yield* projects.locateDirectory(projectId, ref).pipe(
          Effect.timeout(DISK_TIMEOUT),
          Effect.map(({ mount, driver, directory }): NotesFolder => ({
            ref,
            folders: trailAbove({ project, mount }, driver, directory).map(({ name }) => name),
            missing: false,
          })),
          Effect.orElseSucceed((): NotesFolder => ({ ref, folders: [], missing: true })),
        );
      });

      const prepareDefault = Effect.fnUntraced(function* (projectId: ProjectId) {
        const [mount] = (yield* projects.get(projectId)).mounts;
        if (!mount) return yield* new PathNotFound({ path: DEFAULT_NOTES_FOLDER });
        const { driver, directory } = yield* projects.locateDirectory(projectId, mount.root);
        const notes = { source: directory.source, id: driver.resolve(directory.id, DEFAULT_NOTES_FOLDER) };
        const actor = yield* CurrentActor;
        yield* driver.create(directory.id, DEFAULT_NOTES_FOLDER, "directory").pipe(
          Effect.andThen(audit.record({ actor, action: "CreateDirectory", target: JSON.stringify(notes) })),
          Effect.catchTag("SourceError", (error) =>
            error.reason === "AlreadyExists" ? Effect.void : Effect.fail(error),
          ),
        );
        return yield* projects.locateDirectory(projectId, notes);
      });

      return NotesFolders.of({
        get,
        set: Effect.fn("NotesFolders.set")(function* (projectId, requested) {
          yield* projects.get(projectId);
          const folder = requested && (yield* projects.locateDirectory(projectId, requested)).directory;
          yield* folder ? store.save(projectId, folder) : store.remove(projectId);
          yield* audit.record({
            actor: yield* CurrentActor,
            action: "SetNotesFolder",
            target: JSON.stringify({ projectId, folder }),
          });
          return yield* get(projectId);
        }),
        prepare: Effect.fn("NotesFolders.prepare")(function* (projectId) {
          const chosen = yield* store.find(projectId);
          return yield* Option.isSome(chosen)
            ? projects.locateDirectory(projectId, chosen.value)
            : prepareDefault(projectId);
        }),
        relocate: Effect.fn("NotesFolders.relocate")(function* (driver, from, to) {
          const affected = (yield* store.list).filter(({ ref }) => contains(driver, from, ref));
          if (affected.length === 0) return;
          const moves = affected.flatMap(followMove(yield* projects.list, driver, from, to));
          yield* Effect.forEach(moves, (move) => store.save(move.projectId, move.to), { discard: true });
        }),
      });
    }),
  );
}
