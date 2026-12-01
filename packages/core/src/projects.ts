import {
  type ChatId,
  type Crumb,
  type DirectoryError,
  DirectoryMissing,
  type Entry,
  type EntryLocation,
  type EntryError,
  entryKey,
  type EntryRef,
  type FileError,
  FolderInUse,
  type NewProject,
  NotADirectory,
  NotAFile,
  OutsideProject,
  PathNotFound,
  type Project,
  type ProjectCandidate,
  type ProjectFolderError,
  type ProjectIcon,
  type ProjectId,
  ProjectNotFound,
  type SourceId,
  SourceUnavailable,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option, PubSub, Semaphore, Stream } from "effect";
import {
  AuditLog,
  CurrentActor,
  FavoriteStore,
  NotesFolderStore,
  type ProjectEntry,
  type ProjectEntryMove,
  ProjectStore,
  type SourceDriver,
  SourceDrivers,
  type ProjectCopy,
  type SourceEntry,
  type Worktree,
} from "./ports.ts";

export const contains = (driver: SourceDriver, outer: EntryRef, inner: EntryRef) =>
  outer.source === inner.source && driver.contains(outer.id, inner.id);

export const ownerOf = (projects: ReadonlyArray<Project>, driver: SourceDriver, ref: EntryRef) =>
  projects.find(({ folder }) => contains(driver, folder.ref, ref));

export const pathIn = ({ folder }: Project, driver: SourceDriver, ref: EntryRef) => {
  if (!contains(driver, folder.ref, ref)) return null;
  const below = driver.relative(folder.ref.id, ref.id);
  return below === "." ? folder.name : `${folder.name}/${below}`;
};

export const followMove =
  (projects: ReadonlyArray<Project>, driver: SourceDriver, from: EntryRef, to: EntryRef) =>
  ({ projectId, ref }: ProjectEntry): ReadonlyArray<ProjectEntryMove> => {
    const moved = { source: to.source, id: driver.resolve(to.id, driver.relative(from.id, ref.id)) };
    const project = projects.find(({ id }) => id === projectId);
    return project && contains(driver, project.folder.ref, moved) ? [{ projectId, ref, to: moved }] : [];
  };

export const locationIn = (
  project: Project,
  driver: SourceDriver,
  { ref, kind }: Pick<Entry, "ref" | "kind">,
): EntryLocation => ({
  project: project.id,
  directory: kind === "directory" ? ref : { source: ref.source, id: driver.parent(ref.id) },
});

export const trailTo = (
  start: Crumb,
  driver: SourceDriver,
  { source, id }: EntryRef,
): ReadonlyArray<Crumb> => [
  start,
  ...driver.trail(start.ref.id, id).map((crumb) => ({ ref: { source, id: crumb.id }, name: crumb.name })),
];

export const trailAbove = (
  { name, folder: { ref } }: Project,
  driver: SourceDriver,
  { source, id }: EntryRef,
) => (id === ref.id ? [] : trailTo({ ref, name }, driver, { source, id: driver.parent(id) }));

export const statIfExists = (driver: SourceDriver, ref: EntryRef) =>
  driver.stat(ref.id).pipe(
    Effect.map(Option.some),
    Effect.catchTag("SourceError", (error) =>
      error.reason === "NotFound" ? Effect.succeedNone : Effect.fail(error),
    ),
  );

const uses =
  (folder: EntryRef) =>
  ({ folder: { ref } }: Project) =>
    entryKey(ref) === entryKey(folder);

export interface LocatedDirectory {
  readonly project: Project;
  readonly driver: SourceDriver;
  readonly directory: EntryRef;
}

export interface ResolvedEntry {
  readonly project: Project;
  readonly driver: SourceDriver;
  readonly ref: EntryRef;
  readonly entry: SourceEntry;
}

export class Projects extends Context.Service<
  Projects,
  {
    readonly inspectFolder: (
      folder: EntryRef,
    ) => Effect.Effect<Pick<ProjectCandidate, "folder" | "project">, ProjectFolderError>;
    readonly create: (project: NewProject) => Effect.Effect<Project, ProjectFolderError, CurrentActor>;
    readonly createCopy: (
      project: Project,
      worktree: Worktree,
      chatId: ChatId,
    ) => Effect.Effect<ProjectCopy, never, CurrentActor>;
    readonly removeCopy: (copy: ProjectCopy) => Effect.Effect<void, never, CurrentActor>;
    readonly list: Effect.Effect<ReadonlyArray<Project>>;
    readonly copies: Effect.Effect<ReadonlyArray<Project>>;
    readonly all: Effect.Effect<ReadonlyArray<Project>>;
    readonly rename: (id: ProjectId, name: string) => Effect.Effect<Project, ProjectNotFound, CurrentActor>;
    readonly setIcon: (
      id: ProjectId,
      icon: ProjectIcon,
    ) => Effect.Effect<Project, ProjectNotFound, CurrentActor>;
    readonly remove: (id: ProjectId) => Effect.Effect<void, ProjectNotFound, CurrentActor>;
    readonly changeFolder: (
      id: ProjectId,
      folder: EntryRef,
    ) => Effect.Effect<Project, ProjectNotFound | ProjectFolderError, CurrentActor>;
    readonly get: (id: ProjectId) => Effect.Effect<Project, ProjectNotFound>;
    readonly watch: (id: ProjectId) => Stream.Stream<Project, ProjectNotFound>;
    readonly watchAll: Stream.Stream<ReadonlyArray<Project>>;
    readonly watchCopies: Stream.Stream<ReadonlyArray<Project>>;
    readonly driverFor: (source: SourceId) => Effect.Effect<SourceDriver, SourceUnavailable>;
    readonly locateDirectory: (
      id: ProjectId,
      directory: EntryRef,
    ) => Effect.Effect<LocatedDirectory, DirectoryError>;
    readonly locateEntry: (id: ProjectId, entry: EntryRef) => Effect.Effect<ResolvedEntry, EntryError>;
    readonly locateFile: (id: ProjectId, file: EntryRef) => Effect.Effect<ResolvedEntry, FileError>;
    readonly resolvePath: (
      id: ProjectId,
      path: string,
    ) => Effect.Effect<EntryRef, ProjectNotFound | SourceUnavailable | PathNotFound>;
    readonly pathsIn: (id: ProjectId) => Effect.Effect<(ref: EntryRef) => string | null, ProjectNotFound>;
  }
>()("@starlight/core/Projects") {
  static readonly layer = Layer.effect(Projects)(
    Effect.gen(function* () {
      const drivers = yield* SourceDrivers;
      const store = yield* ProjectStore;
      const favorites = yield* FavoriteStore;
      const notesFolders = yield* NotesFolderStore;
      const audit = yield* AuditLog;
      const changes = yield* PubSub.unbounded<ProjectId>();
      const assigning = yield* Semaphore.make(1);

      const all = Effect.zipWith(store.list, store.copies, (listed, copies) => [...listed, ...copies]);

      const get = (id: ProjectId) =>
        store.findById(id).pipe(
          Effect.flatMap(
            Option.match({
              onNone: () => Effect.fail(new ProjectNotFound({ projectId: id })),
              onSome: Effect.succeed,
            }),
          ),
        );

      const driverFor = (source: SourceId) => {
        const found = drivers.get(source);
        return found ? Effect.succeed(found) : Effect.fail(new SourceUnavailable({ source }));
      };

      const resolveFolder = Effect.fn("Projects.resolveFolder")(function* (requested: EntryRef) {
        const { source } = requested;
        const driver = yield* driverFor(source);
        const id = yield* driver.canonicalize(requested.id);
        const entry = yield* driver.stat(id);
        if (entry.kind !== "directory") return yield* new NotADirectory({ entry: requested });
        return { driver, folder: { ref: { source, id }, name: entry.name } };
      });

      const ensureUnused = Effect.fnUntraced(function* (folder: EntryRef) {
        const project = (yield* all).find(uses(folder));
        if (project) return yield* new FolderInUse({ folder, projectName: project.name });
      });

      const findExisting = Effect.fnUntraced(function* (folder: EntryRef) {
        const existing = (yield* store.list).find(uses(folder));
        if (existing) return existing;
        yield* ensureUnused(folder);
        return null;
      });

      const movesInto = Effect.fnUntraced(function* (
        folder: EntryRef,
        driver: SourceDriver,
        project: Project,
      ) {
        const { id: projectId, folder: previous } = project;
        const moved = { ...project, folder: { ...previous, ref: folder } };
        const follow = followMove([moved], driver, previous.ref, folder);
        const favorited = (yield* favorites.list(projectId)).flatMap((favorite) =>
          favorite._tag === "Entry" ? [favorite.ref] : [],
        );
        return [...favorited, ...Option.toArray(yield* notesFolders.find(projectId))]
          .filter((ref) => !contains(driver, folder, ref))
          .flatMap((ref) => follow({ projectId, ref }));
      });

      const recordChange = Effect.fn("Projects.recordChange")(function* (
        projectId: ProjectId,
        action: string,
        details?: object,
      ) {
        yield* PubSub.publish(changes, projectId);
        const target = JSON.stringify({ projectId, ...details });
        yield* audit.record({ actor: yield* CurrentActor, action, target });
      });

      const observe = <A, E>(load: Effect.Effect<A, E>, concerns: (changed: ProjectId) => boolean) =>
        Stream.unwrap(
          Effect.map(PubSub.subscribe(changes), (subscription) =>
            Stream.concat(
              Stream.fromEffect(load),
              Stream.fromSubscription(subscription).pipe(
                Stream.filter(concerns),
                Stream.mapEffect(() => load),
              ),
            ),
          ),
        );

      const isDirectory = (driver: SourceDriver, ref: EntryRef) =>
        driver.stat(ref.id).pipe(
          Effect.map((entry) => entry.kind === "directory"),
          Effect.orElseSucceed(() => false),
        );

      const missing = Effect.fn("Projects.missing")(function* (
        { folder }: Project,
        driver: SourceDriver,
        requested: EntryRef,
      ) {
        const ancestors = [
          folder.ref,
          ...driver
            .trail(folder.ref.id, requested.id)
            .map(({ id }) => ({ source: requested.source, id }))
            .slice(0, -1),
        ].reverse();
        const nearest = yield* Effect.findFirst(ancestors, (ref) => isDirectory(driver, ref));
        return yield* new DirectoryMissing({ entry: requested, nearest: Option.getOrNull(nearest) });
      });

      const locateEntry = Effect.fn("Projects.locateEntry")(function* (id: ProjectId, requested: EntryRef) {
        const project = yield* get(id);
        const driver = yield* driverFor(requested.source);
        const folder = project.folder.ref;
        if (!contains(driver, folder, requested)) return yield* new OutsideProject({ entry: requested });
        const ref = { source: requested.source, id: yield* driver.canonicalize(requested.id) };
        if (!contains(driver, folder, ref)) return yield* new OutsideProject({ entry: requested });
        return { project, driver, ref, entry: yield* driver.stat(ref.id) };
      });

      return Projects.of({
        inspectFolder: Effect.fn("Projects.inspectFolder")(function* (requested) {
          const { folder } = yield* resolveFolder(requested);
          return { folder, project: yield* findExisting(folder.ref) };
        }),
        create: Effect.fn("Projects.create")(function* ({ folder: requested, ...details }) {
          const { folder } = yield* resolveFolder(requested);
          return yield* assigning.withPermit(
            Effect.gen(function* () {
              const existing = yield* findExisting(folder.ref);
              if (existing) return existing;
              const project = yield* store.create({ ...details, folder });
              yield* recordChange(project.id, "CreateProject", { folder: folder.ref });
              return project;
            }),
          );
        }),
        createCopy: Effect.fn("Projects.createCopy")(function* (project, worktree, chatId) {
          const copy = yield* store.createCopy(project, worktree, chatId);
          yield* recordChange(copy.projectId, "CreateProjectCopy", worktree).pipe(
            Effect.ignoreCause({ log: true }),
          );
          return copy;
        }),
        removeCopy: Effect.fn("Projects.removeCopy")(function* ({ projectId }) {
          yield* store.remove(projectId);
          yield* recordChange(projectId, "RemoveProjectCopy");
        }),
        list: store.list,
        copies: store.copies,
        all,
        rename: Effect.fn("Projects.rename")(function* (id, name) {
          const project = yield* get(id);
          yield* store.rename(id, name);
          yield* recordChange(id, "RenameProject");
          return { ...project, name };
        }),
        setIcon: Effect.fn("Projects.setIcon")(function* (id, icon) {
          const project = yield* get(id);
          yield* store.setIcon(id, icon);
          yield* recordChange(id, "SetProjectIcon");
          return { ...project, icon };
        }),
        remove: Effect.fn("Projects.remove")(function* (id) {
          yield* get(id);
          yield* store.remove(id);
          yield* recordChange(id, "DeleteProject").pipe(Effect.ignoreCause({ log: true }));
        }),
        changeFolder: Effect.fn("Projects.changeFolder")(function* (id, requested) {
          const { driver, folder } = yield* resolveFolder(requested);
          return yield* assigning.withPermit(
            Effect.gen(function* () {
              const project = yield* get(id);
              if (uses(folder.ref)(project)) return project;
              yield* ensureUnused(folder.ref);
              yield* store.changeFolder(id, folder.ref, yield* movesInto(folder.ref, driver, project));
              yield* recordChange(id, "ChangeProjectFolder", { from: project.folder.ref, to: folder.ref });
              return yield* get(id);
            }),
          );
        }),
        get,
        watch: (id) => observe(get(id), (changed) => changed === id),
        watchAll: observe(all, () => true),
        watchCopies: observe(store.copies, () => true),
        driverFor,
        locateDirectory: Effect.fn("Projects.locateDirectory")(function* (id, requested) {
          const project = yield* get(id);
          const driver = yield* driverFor(requested.source);
          const folder = project.folder.ref;
          if (!contains(driver, folder, requested)) return yield* new OutsideProject({ entry: requested });
          const entry = yield* statIfExists(driver, requested);
          if (Option.isNone(entry) || entry.value.kind !== "directory")
            return yield* missing(project, driver, requested);
          const directory = { source: requested.source, id: yield* driver.canonicalize(requested.id) };
          if (!contains(driver, folder, directory)) return yield* new OutsideProject({ entry: requested });
          return { project, driver, directory };
        }),
        locateEntry,
        locateFile: Effect.fn("Projects.locateFile")(function* (id, requested) {
          const located = yield* locateEntry(id, requested);
          if (located.entry.kind !== "file") return yield* new NotAFile({ entry: requested });
          return located;
        }),
        resolvePath: Effect.fn("Projects.resolvePath")(function* (id, path) {
          const { folder } = yield* get(id);
          const { source, id: root } = folder.ref;
          const [name, ...rest] = path.split("/").filter((segment) => segment !== "" && segment !== ".");
          if (name !== folder.name) return yield* new PathNotFound({ path });
          const driver = yield* driverFor(source);
          const resolved = driver.resolve(root, rest.join("/"));
          if (!driver.contains(root, resolved)) return yield* new PathNotFound({ path });
          return { source, id: resolved };
        }),
        pathsIn: (id) =>
          Effect.map(get(id), (project) => (ref) => {
            const driver = drivers.get(ref.source);
            return driver ? pathIn(project, driver, ref) : null;
          }),
      });
    }),
  );
}
