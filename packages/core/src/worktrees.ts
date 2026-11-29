import {
  type EntryRef,
  mountNameOf,
  type ProjectId,
  type ProjectNotFound,
  WorktreeFailed,
  type WorktreeOptions,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option } from "effect";
import {
  type CurrentActor,
  GitSettingStore,
  IdGenerator,
  ProjectStore,
  RepositoryDrivers,
  type Worktree,
} from "./ports.ts";
import { Projects, statIfExists } from "./projects.ts";
import { Repositories } from "./repositories.ts";

const ID_LENGTH = 8;
const SLUG_LENGTH = 40;

const branchFor = (title: string, id: string) => {
  const words = title
    .normalize("NFKD")
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? ["chat"];
  return `starlight/${words.join("-").slice(0, SLUG_LENGTH)}-${id}`;
};

export class Worktrees extends Context.Service<
  Worktrees,
  {
    readonly options: (projectId: ProjectId) => Effect.Effect<WorktreeOptions, ProjectNotFound>;
    readonly add: <A, E, R>(
      projectId: ProjectId,
      base: string,
      title: string,
      use: (copy: ProjectId) => Effect.Effect<A, E, R>,
    ) => Effect.Effect<A, E | ProjectNotFound | WorktreeFailed, R | CurrentActor>;
    readonly find: (projectId: ProjectId) => Effect.Effect<Option.Option<Worktree>>;
    readonly hasUnsavedWork: (worktree: Worktree) => Effect.Effect<boolean>;
    readonly remove: (
      worktree: Worktree,
      discard: boolean,
    ) => Effect.Effect<Option.Option<EntryRef>, never, CurrentActor>;
  }
>()("@starlight/core/Worktrees") {
  static readonly layer = Layer.effect(Worktrees)(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const repositories = yield* Repositories;
      const store = yield* ProjectStore;
      const drivers = yield* RepositoryDrivers;
      const settings = yield* GitSettingStore;
      const ids = yield* IdGenerator;

      const open = Effect.fnUntraced(function* ({ source, id }: EntryRef) {
        const driver = drivers.get(source);
        if (!driver) return Option.none();
        const found = yield* driver.find(id, (root) => root === id);
        if (Option.isNone(found)) return Option.none();
        const repository = found.value;
        return Option.some({ driver, repository, allowed: yield* settings.allowed(repository.id) });
      });

      const exists = (ref: EntryRef) =>
        Effect.flatMap(projects.driverFor(ref.source), (driver) => statIfExists(driver, ref)).pipe(
          Effect.map(Option.isSome),
          Effect.orElseSucceed(() => true),
        );

      const openProject = Effect.fnUntraced(
        function* (projectId: ProjectId) {
          const project = yield* projects.get(projectId);
          const [mount, ...others] = project.mounts;
          if (!mount || others.length > 0) return Option.none();
          const opened = yield* open(mount.root);
          if (Option.isNone(opened) || (yield* repositories.list(projectId)).length > 1) return Option.none();
          const { source, id } = mount.root;
          const submodules = (yield* projects.driverFor(source)).resolve(id, ".gitmodules");
          if (yield* exists({ source, id: submodules })) return Option.none();
          return Option.some({ project, mount, ...opened.value });
        },
        Effect.catchTag("SourceUnavailable", () => Effect.succeedNone),
      );

      const hasUnsavedWork = Effect.fn("Worktrees.hasUnsavedWork")(
        function* ({ folder }: Worktree) {
          if (!(yield* exists(folder))) return false;
          const opened = yield* open(folder);
          if (Option.isNone(opened)) return true;
          const { driver, repository, allowed } = opened.value;
          return yield* driver.hasUnsavedWork(repository, allowed);
        },
        Effect.orElseSucceed(() => true),
      );

      const removeFolder = Effect.fnUntraced(
        function* (worktree: Worktree, discard: boolean) {
          if (!discard && (yield* hasUnsavedWork(worktree))) return;
          const opened = yield* open(worktree.repository);
          if (Option.isNone(opened)) return;
          const { driver, repository, allowed } = opened.value;
          yield* driver.removeWorktree(
            repository,
            allowed,
            { ...worktree, folder: worktree.folder.id },
            discard,
          );
        },
        Effect.ignoreCause({ log: true }),
      );

      return Worktrees.of({
        options: Effect.fn("Worktrees.options")(function* (projectId) {
          const opened = yield* openProject(projectId);
          if (Option.isNone(opened)) return { _tag: "Unavailable" } as const;
          const { project, mount, driver, repository, allowed } = opened.value;
          return yield* Effect.gen(function* () {
            const found = yield* driver.bases(repository, allowed);
            if (Option.isNone(found)) return { _tag: "Unavailable" } as const;
            const { total } = yield* driver.changes(repository, allowed, repository.root, 0);
            return { _tag: "Ready", ...found.value, uncommitted: total } as const;
          }).pipe(
            Effect.catchTags({
              SettingsBlocked: (blocked) =>
                Effect.succeed({
                  _tag: "Blocked",
                  repository: { id: repository.id, name: mountNameOf(project, mount) },
                  settings: blocked.settings,
                } as const),
              RepositoryFailed: ({ message }) => Effect.succeed({ _tag: "Failed", message } as const),
            }),
          );
        }),
        add: Effect.fn("Worktrees.add")(function* (projectId, base, title, use) {
          const opened = yield* openProject(projectId);
          if (Option.isNone(opened))
            return yield* new WorktreeFailed({ reason: "This project can’t use separate copies." });
          const { project, mount, driver, repository, allowed } = opened.value;
          const id = (yield* ids.next).slice(0, ID_LENGTH);
          const branch = branchFor(title, id);
          const failed = ({ message }: Error) => new WorktreeFailed({ reason: message });
          yield* Effect.mapError(driver.updateBase(repository, allowed, base), failed);
          return yield* Effect.gen(function* () {
            const { folder, start } = yield* Effect.mapError(
              driver.addWorktree(repository, allowed, { id, branch, base }),
              failed,
            );
            const worktree = yield* projects.createCopy(project, mount, {
              repository: mount.root,
              folder: { source: mount.root.source, id: folder },
              branch,
              start,
            });
            return yield* use(worktree.projectId).pipe(
              Effect.onError(() =>
                Effect.andThen(projects.removeCopy(worktree), removeFolder(worktree, true)),
              ),
            );
          }).pipe(Effect.uninterruptible);
        }),
        find: store.findWorktree,
        hasUnsavedWork,
        remove: Effect.fn("Worktrees.remove")(function* (worktree, discard) {
          yield* Effect.ignoreCause(projects.removeCopy(worktree), { log: true });
          yield* removeFolder(worktree, discard);
          return (yield* exists(worktree.folder)) ? Option.some(worktree.folder) : Option.none();
        }),
      });
    }),
  );
}
