import {
  type Crumb,
  type DirectoryError,
  DirectoryMissing,
  type Entry,
  type EntryLocation,
  type EntryError,
  type EntryRef,
  type FileError,
  type Mount,
  mountNameOf,
  type MountError,
  NotADirectory,
  NotAFile,
  OutsideProject,
  PathNotFound,
  type Project,
  type ProjectIcon,
  type ProjectId,
  ProjectNotFound,
  type SourceId,
  SourceUnavailable,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option, PubSub, Stream } from "effect";
import {
  AuditLog,
  CurrentActor,
  FavoriteStore,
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

const mountOf = (project: Project, driver: SourceDriver, ref: EntryRef) =>
  project.mounts.find(({ root }) => contains(driver, root, ref));

export const ownerOf = (projects: ReadonlyArray<Project>, driver: SourceDriver, ref: EntryRef) => {
  for (const project of projects) {
    const mount = mountOf(project, driver, ref);
    if (mount) return { project, mount };
  }
  return undefined;
};

export const pathIn = (project: Project, driver: SourceDriver, ref: EntryRef) => {
  const mount = mountOf(project, driver, ref);
  if (!mount) return null;
  const below = driver.relative(mount.root.id, ref.id);
  return below === "." ? mount.name : `${mount.name}/${below}`;
};

export const followMove =
  (projects: ReadonlyArray<Project>, driver: SourceDriver, from: EntryRef, to: EntryRef) =>
  ({ projectId, ref }: ProjectEntry): ReadonlyArray<ProjectEntryMove> => {
    const moved = { source: to.source, id: driver.resolve(to.id, driver.relative(from.id, ref.id)) };
    const project = projects.find(({ id }) => id === projectId);
    return project && mountOf(project, driver, moved) ? [{ projectId, ref, to: moved }] : [];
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
  { project, mount }: { readonly project: Project; readonly mount: Mount },
  driver: SourceDriver,
  { source, id }: EntryRef,
) =>
  id === mount.root.id
    ? []
    : trailTo({ ref: mount.root, name: mountNameOf(project, mount) }, driver, {
        source,
        id: driver.parent(id),
      });

export const statIfExists = (driver: SourceDriver, ref: EntryRef) =>
  driver.stat(ref.id).pipe(
    Effect.map(Option.some),
    Effect.catchTag("SourceError", (error) =>
      error.reason === "NotFound" ? Effect.succeedNone : Effect.fail(error),
    ),
  );

const uniqueName = (name: string, mounts: ReadonlyArray<Mount>) => {
  const taken = new Set(mounts.map((mount) => mount.name));
  let candidate = name;
  for (let copy = 2; taken.has(candidate); copy += 1) candidate = `${name} ${copy}`;
  return candidate;
};

export interface LocatedDirectory {
  readonly mount: Mount;
  readonly driver: SourceDriver;
  readonly directory: EntryRef;
}

export interface MountedEntry {
  readonly mount: Mount;
  readonly driver: SourceDriver;
  readonly ref: EntryRef;
  readonly entry: SourceEntry;
}

export class Projects extends Context.Service<
  Projects,
  {
    readonly create: (root: EntryRef) => Effect.Effect<Project, MountError, CurrentActor>;
    readonly createCopy: (
      project: Project,
      mount: Mount,
      worktree: Worktree,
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
    readonly addMount: (
      id: ProjectId,
      root: EntryRef,
    ) => Effect.Effect<Project, ProjectNotFound | MountError, CurrentActor>;
    readonly removeMount: (
      id: ProjectId,
      root: EntryRef,
    ) => Effect.Effect<Project, ProjectNotFound, CurrentActor>;
    readonly get: (id: ProjectId) => Effect.Effect<Project, ProjectNotFound>;
    readonly watch: (id: ProjectId) => Stream.Stream<Project, ProjectNotFound>;
    readonly watchAll: Stream.Stream<ReadonlyArray<Project>>;
    readonly watchCopies: Stream.Stream<ReadonlyArray<Project>>;
    readonly driverFor: (source: SourceId) => Effect.Effect<SourceDriver, SourceUnavailable>;
    readonly locateDirectory: (
      id: ProjectId,
      directory: EntryRef,
    ) => Effect.Effect<LocatedDirectory, DirectoryError>;
    readonly locateEntry: (id: ProjectId, entry: EntryRef) => Effect.Effect<MountedEntry, EntryError>;
    readonly locateFile: (id: ProjectId, file: EntryRef) => Effect.Effect<MountedEntry, FileError>;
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
      const audit = yield* AuditLog;
      const changes = yield* PubSub.unbounded<ProjectId>();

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

      const prepareMount = Effect.fn("Projects.prepareMount")(function* (root: EntryRef) {
        const driver = yield* driverFor(root.source);
        const id = yield* driver.canonicalize(root.id);
        const entry = yield* driver.stat(id);
        if (entry.kind !== "directory") return yield* new NotADirectory({ entry: root });
        return { root: { source: root.source, id }, name: entry.name } satisfies Mount;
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
        mount: Mount,
        driver: SourceDriver,
        requested: EntryRef,
      ) {
        const ancestors = [
          mount.root,
          ...driver
            .trail(mount.root.id, requested.id)
            .map(({ id }) => ({ source: requested.source, id }))
            .slice(0, -1),
        ].reverse();
        const nearest = yield* Effect.findFirst(ancestors, (ref) => isDirectory(driver, ref));
        return yield* new DirectoryMissing({ entry: requested, nearest: Option.getOrNull(nearest) });
      });

      const locateEntry = Effect.fn("Projects.locateEntry")(function* (id: ProjectId, requested: EntryRef) {
        const project = yield* get(id);
        const driver = yield* driverFor(requested.source);
        if (!mountOf(project, driver, requested)) return yield* new OutsideProject({ entry: requested });
        const ref = { source: requested.source, id: yield* driver.canonicalize(requested.id) };
        const mount = mountOf(project, driver, ref);
        if (!mount) return yield* new OutsideProject({ entry: requested });
        return { mount, driver, ref, entry: yield* driver.stat(ref.id) };
      });

      const uncoveredWithout = Effect.fnUntraced(function* (project: Project, root: EntryRef) {
        const mounts = project.mounts.filter(
          (mount) => mount.root.source !== root.source || mount.root.id !== root.id,
        );
        return (yield* favorites.list(project.id)).flatMap((favorite) => {
          if (favorite._tag === "Chat") return [];
          const driver = drivers.get(favorite.ref.source);
          return driver && mountOf({ ...project, mounts }, driver, favorite.ref) ? [] : [favorite.ref];
        });
      });

      return Projects.of({
        create: Effect.fn("Projects.create")(function* (root) {
          const mount = yield* prepareMount(root);
          const project = yield* store.create({ name: mount.name, mounts: [mount] });
          yield* recordChange(project.id, "CreateProject", { root: mount.root });
          return project;
        }),
        createCopy: Effect.fn("Projects.createCopy")(function* (project, mount, worktree) {
          const copy = yield* store.createCopy({ name: project.name, mount: mount.name }, worktree);
          yield* recordChange(copy.projectId, "CreateProjectCopy", worktree);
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
        addMount: Effect.fn("Projects.addMount")(function* (id, root) {
          const project = yield* get(id);
          const prepared = yield* prepareMount(root);
          const mount = { ...prepared, name: uniqueName(prepared.name, project.mounts) };
          yield* store.addMount(id, mount);
          yield* recordChange(id, "AddMount", { root: mount.root });
          return yield* get(id);
        }),
        removeMount: Effect.fn("Projects.removeMount")(function* (id, root) {
          const project = yield* get(id);
          yield* store.removeMount(id, root, yield* uncoveredWithout(project, root));
          yield* recordChange(id, "RemoveMount", { root });
          return yield* get(id);
        }),
        get,
        watch: (id) => observe(get(id), (changed) => changed === id),
        watchAll: observe(all, () => true),
        watchCopies: observe(store.copies, () => true),
        driverFor,
        locateDirectory: Effect.fn("Projects.locateDirectory")(function* (id, requested) {
          const project = yield* get(id);
          const driver = yield* driverFor(requested.source);
          const lexicalMount = mountOf(project, driver, requested);
          if (!lexicalMount) return yield* new OutsideProject({ entry: requested });
          const entry = yield* statIfExists(driver, requested);
          if (Option.isNone(entry) || entry.value.kind !== "directory")
            return yield* missing(lexicalMount, driver, requested);
          const directory = { source: requested.source, id: yield* driver.canonicalize(requested.id) };
          const mount = mountOf(project, driver, directory);
          if (!mount) return yield* new OutsideProject({ entry: requested });
          return { mount, driver, directory };
        }),
        locateEntry,
        locateFile: Effect.fn("Projects.locateFile")(function* (id, requested) {
          const located = yield* locateEntry(id, requested);
          if (located.entry.kind !== "file") return yield* new NotAFile({ entry: requested });
          return located;
        }),
        resolvePath: Effect.fn("Projects.resolvePath")(function* (id, path) {
          const project = yield* get(id);
          const [name, ...rest] = path.split("/").filter((segment) => segment !== "" && segment !== ".");
          const mount = project.mounts.find((candidate) => candidate.name === name);
          if (!mount) return yield* new PathNotFound({ path });
          const driver = yield* driverFor(mount.root.source);
          const resolved = driver.resolve(mount.root.id, rest.join("/"));
          if (!driver.contains(mount.root.id, resolved)) return yield* new PathNotFound({ path });
          return { source: mount.root.source, id: resolved };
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
