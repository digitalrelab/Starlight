import {
  baseName,
  type EntryRef,
  isRemoteBase,
  mountNameOf,
  type ProjectId,
  type ProjectNotFound,
  type RepositoryId,
  type StepTitle,
  type WorktreeOptions,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option } from "effect";
import { phrase, plain } from "./agent-tools/tool.ts";
import { makeKeyedLimit } from "./keyed-limit.ts";
import {
  AuditLog,
  CurrentActor,
  GitSettingStore,
  IdGenerator,
  type ProjectCopy,
  ProjectStore,
  RepositoryDrivers,
  RepositoryFailed,
  type Worktree,
} from "./ports.ts";
import { Projects, statIfExists } from "./projects.ts";
import { Repositories } from "./repositories.ts";

const ID_LENGTH = 8;
const SLUG_LENGTH = 40;
const SETTINGS_BLOCKED =
  "Git needs your OK to use this repository’s settings. Review them in the bottom bar in Files, then try again.";

const branchFor = (title: string, id: string) => {
  const words = title
    .normalize("NFKD")
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? ["chat"];
  return `starlight/${words.join("-").slice(0, SLUG_LENGTH)}-${id}`;
};

export type TrackStep = <A, E, R>(title: StepTitle, work: Effect.Effect<A, E, R>) => Effect.Effect<A, E, R>;

export class Worktrees extends Context.Service<
  Worktrees,
  {
    readonly options: (projectId: ProjectId) => Effect.Effect<WorktreeOptions, ProjectNotFound>;
    readonly add: (options: {
      readonly projectId: ProjectId;
      readonly base: string;
      readonly title: string;
      readonly track: TrackStep;
      readonly attach: (copy: ProjectId) => Effect.Effect<void>;
    }) => Effect.Effect<ProjectId, ProjectNotFound | RepositoryFailed, CurrentActor>;
    readonly find: (projectId: ProjectId) => Effect.Effect<Option.Option<ProjectCopy>>;
    readonly hasUnsavedWork: (worktree: Worktree) => Effect.Effect<boolean>;
    readonly remove: (
      copy: ProjectCopy,
      discard: boolean,
      stopAgent: Effect.Effect<void>,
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
      const audit = yield* AuditLog;
      const exclusively = yield* makeKeyedLimit<RepositoryId>(1);

      const open = Effect.fnUntraced(function* ({ source, id }: EntryRef) {
        const driver = drivers.get(source);
        if (!driver) return Option.none();
        const found = yield* driver.find(id, (root) => root === id);
        if (Option.isNone(found)) return Option.none();
        const repository = found.value;
        return Option.some({ driver, repository, allowed: yield* settings.allowed(repository.id) });
      });

      const mayExist = (ref: EntryRef) =>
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
          if (yield* mayExist({ source, id: submodules })) return Option.none();
          return Option.some({ project, mount, ...opened.value });
        },
        Effect.catchTag("SourceUnavailable", () => Effect.succeedNone),
      );

      const hasUnsavedWork = Effect.fn("Worktrees.hasUnsavedWork")(
        function* ({ folder }: Worktree) {
          if (!(yield* mayExist(folder))) return false;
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
            const [found, { total }] = yield* Effect.all(
              [driver.bases(repository, allowed), driver.changes(repository, allowed, repository.root, 0)],
              { concurrency: "unbounded" },
            );
            if (Option.isNone(found)) return { _tag: "Unavailable" } as const;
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
        add: Effect.fn("Worktrees.add")(
          function* ({ projectId, base, title, track, attach }) {
            const name = plain(baseName(base));

            const opening = Effect.flatMap(openProject(projectId), (opened) =>
              Option.isSome(opened)
                ? Effect.succeed(opened.value)
                : new RepositoryFailed({ message: "This project can’t use separate copies." }),
            );

            const updating = Effect.tap(opening, ({ driver, repository, allowed }) =>
              exclusively(repository.id, driver.updateBase(repository, allowed, base)),
            );

            const create = Effect.fnUntraced(function* ({
              project,
              mount,
              driver,
              repository,
              allowed,
            }: Effect.Success<typeof opening>) {
              const id = (yield* ids.next).slice(0, ID_LENGTH);
              const branch = branchFor(title, id);
              const { folder, start } = yield* driver.addWorktree(repository, allowed, {
                id,
                branch,
                base,
              });
              const worktree: Worktree = {
                repository: mount.root,
                folder: { source: mount.root.source, id: folder },
                branch,
                start,
              };
              return yield* projects.createCopy(project, mount, worktree).pipe(
                Effect.flatMap((copy) =>
                  attach(copy.projectId).pipe(
                    Effect.onError(() => projects.removeCopy(copy)),
                    Effect.as(copy.projectId),
                  ),
                ),
                Effect.onError(() => removeFolder(worktree, true)),
              );
            }, Effect.uninterruptible);

            const creating = phrase("Create", `a separate copy of ${name}`);
            return yield* isRemoteBase(base)
              ? Effect.flatMap(track(phrase("Get", `the latest ${name}`), updating), (opened) =>
                  track(creating, create(opened)),
                )
              : track(creating, Effect.flatMap(opening, create));
          },
          Effect.catchTag("SettingsBlocked", () => new RepositoryFailed({ message: SETTINGS_BLOCKED })),
        ),
        find: store.findCopy,
        hasUnsavedWork,
        remove: Effect.fn("Worktrees.remove")(function* (copy, discard, stopAgent) {
          yield* Effect.ignoreCause(projects.removeCopy(copy), { log: true });
          yield* stopAgent.pipe(
            Effect.andThen(removeFolder(copy, discard)),
            Effect.ignoreCause({ log: true }),
          );
          const { folder } = copy;
          if (yield* mayExist(folder)) return Option.some(folder);
          yield* audit
            .record({
              actor: yield* CurrentActor,
              action: "DeleteWorktree",
              target: JSON.stringify({ folder, discard }),
            })
            .pipe(Effect.ignoreCause({ log: true }));
          return Option.none();
        }),
      });
    }),
  );
}
