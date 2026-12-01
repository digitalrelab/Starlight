import {
  BRANCH_PREFIX,
  type EntryRef,
  isRemoteBase,
  type ProjectId,
  type ProjectNotFound,
  type RepositoryId,
  shortBranchName,
  type WorktreeFolder,
  type WorktreeOptions,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option, Semaphore } from "effect";
import { makeKeyedLimit } from "./keyed-limit.ts";
import {
  AuditLog,
  CurrentActor,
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
const OPEN_CONCURRENCY = 8;
const MEASURE_CONCURRENCY = 2;
const SETTINGS_BLOCKED =
  "Can’t make a separate copy because of this repository’s Git settings. Start a new chat with Project files.";

const branchFor = (name: string) => {
  const words = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? ["chat"];
  return `${BRANCH_PREFIX}${words.join("-").slice(0, SLUG_LENGTH).replace(/-$/, "")}`;
};

export type SetupStep = "Update" | "Create";

export type TrackStep = <A, E, R>(step: SetupStep, work: Effect.Effect<A, E, R>) => Effect.Effect<A, E, R>;

export class Worktrees extends Context.Service<
  Worktrees,
  {
    readonly options: (projectId: ProjectId) => Effect.Effect<WorktreeOptions, ProjectNotFound>;
    readonly add: (options: {
      readonly projectId: ProjectId;
      readonly base: string;
      readonly name: string | null;
      readonly track: TrackStep;
      readonly attach: (copy: ProjectId) => Effect.Effect<void>;
    }) => Effect.Effect<ProjectId, ProjectNotFound | RepositoryFailed, CurrentActor>;
    readonly nameBranch: (copy: ProjectId, name: string) => Effect.Effect<void>;
    readonly find: (projectId: ProjectId) => Effect.Effect<Option.Option<ProjectCopy>>;
    readonly folders: Effect.Effect<ReadonlyArray<WorktreeFolder>>;
    readonly measure: (folder: EntryRef) => Effect.Effect<Option.Option<number>>;
    readonly hasUnsavedWork: (worktree: Worktree) => Effect.Effect<boolean>;
    readonly remove: (
      copy: ProjectCopy,
      discard: boolean,
      stopAgent: Effect.Effect<void, Error>,
    ) => Effect.Effect<Option.Option<EntryRef>, never, CurrentActor>;
  }
>()("@starlight/core/Worktrees") {
  static readonly layer = Layer.effect(Worktrees)(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const repositories = yield* Repositories;
      const store = yield* ProjectStore;
      const ids = yield* IdGenerator;
      const audit = yield* AuditLog;
      const drivers = yield* RepositoryDrivers;
      const exclusively = yield* makeKeyedLimit<RepositoryId>(1);
      const measuring = yield* Semaphore.make(MEASURE_CONCURRENCY);

      const mayExist = (ref: EntryRef) =>
        Effect.flatMap(projects.driverFor(ref.source), (driver) => statIfExists(driver, ref)).pipe(
          Effect.map(Option.isSome),
          Effect.orElseSucceed(() => true),
        );

      const openProject = Effect.fnUntraced(
        function* (projectId: ProjectId) {
          const project = yield* projects.get(projectId);
          const { source, id } = project.folder.ref;
          const opened = yield* repositories.open(project.folder.ref);
          if (Option.isNone(opened) || (yield* repositories.list(projectId)).length > 1) return Option.none();
          const submodules = (yield* projects.driverFor(source)).resolve(id, ".gitmodules");
          if (yield* mayExist({ source, id: submodules })) return Option.none();
          return Option.some({ project, ...opened.value });
        },
        Effect.catchTag("SourceUnavailable", () => Effect.succeedNone),
      );

      const hasUnsavedWork = Effect.fn("Worktrees.hasUnsavedWork")(
        function* ({ folder }: Worktree) {
          if (!(yield* mayExist(folder))) return false;
          const opened = yield* repositories.open(folder);
          if (Option.isNone(opened)) return true;
          const { driver, repository } = opened.value;
          return yield* driver.hasUnsavedWork(repository);
        },
        Effect.orElseSucceed(() => true),
      );

      const removeFolder = Effect.fnUntraced(
        function* (worktree: Worktree, discard: boolean) {
          if (!discard && (yield* hasUnsavedWork(worktree))) return;
          const opened = yield* repositories.open(worktree.repository);
          if (Option.isNone(opened)) return;
          const { driver, repository } = opened.value;
          yield* driver.removeWorktree(repository, { ...worktree, folder: worktree.folder.id }, discard);
        },
        Effect.ignoreCause({ log: true }),
      );

      const branchOf = Effect.fnUntraced(function* (folder: EntryRef) {
        const opened = yield* repositories.open(folder);
        if (Option.isNone(opened)) return null;
        const head = yield* opened.value.driver.head(opened.value.repository);
        return head?._tag === "Branch" ? head.name : null;
      });

      const folders = Effect.gen(function* () {
        const found = yield* Effect.forEach(drivers, ([source, driver]) =>
          Effect.map(driver.worktreeFolders, (all) =>
            all.map(({ id, name }) => ({ ref: { source, id }, name })),
          ),
        );
        const copies = yield* store.copies;
        return yield* Effect.forEach(
          found.flat(),
          Effect.fnUntraced(function* ({ ref, name }) {
            const copy = copies.find(
              ({ folder }) => folder.ref.source === ref.source && folder.ref.id === ref.id,
            );
            return { ref, name, copyId: copy?.id ?? null, branch: copy ? null : yield* branchOf(ref) };
          }),
          { concurrency: OPEN_CONCURRENCY },
        );
      });

      return Worktrees.of({
        folders,
        measure: Effect.fn("Worktrees.measure")(function* ({ source, id }) {
          const driver = drivers.get(source);
          if (!driver || !(yield* driver.worktreeFolders).some((folder) => folder.id === id))
            return Option.none();
          return yield* measuring.withPermit(driver.measureWorktree(id)).pipe(
            Effect.tapError((error) => Effect.logWarning("A separate copy could not be measured", error)),
            Effect.option,
          );
        }),
        options: Effect.fn("Worktrees.options")(function* (projectId) {
          const opened = yield* openProject(projectId);
          if (Option.isNone(opened)) return { _tag: "Unavailable" } as const;
          const { driver, repository } = opened.value;
          return yield* Effect.gen(function* () {
            const [found, { total }] = yield* Effect.all(
              [driver.bases(repository), driver.changes(repository, repository.root, 0)],
              { concurrency: "unbounded" },
            );
            if (Option.isNone(found)) return { _tag: "Unavailable" } as const;
            return { _tag: "Ready", ...found.value, uncommitted: total } as const;
          }).pipe(
            Effect.catchTags({
              SettingsBlocked: () => Effect.succeed({ _tag: "Blocked" } as const),
              RepositoryFailed: ({ message }) => Effect.succeed({ _tag: "Failed", message } as const),
            }),
          );
        }),
        add: Effect.fn("Worktrees.add")(
          function* ({ projectId, base, name, track, attach }) {
            const opening = Effect.flatMap(openProject(projectId), (opened) =>
              Option.isSome(opened)
                ? Effect.succeed(opened.value)
                : new RepositoryFailed({ message: "This project can’t use separate copies." }),
            );

            const updating = Effect.tap(opening, ({ driver, repository }) =>
              exclusively(repository.id, driver.updateBase(repository, base)),
            );

            const create = Effect.fnUntraced(function* ({
              project,
              driver,
              repository,
            }: Effect.Success<typeof opening>) {
              const id = (yield* ids.next).slice(0, ID_LENGTH);
              const branch = name === null ? `${BRANCH_PREFIX}${id}` : `${branchFor(name)}-${id}`;
              const { folder, start } = yield* driver.addWorktree(repository, {
                id,
                branch,
                base,
              });
              const worktree: Worktree = {
                repository: project.folder.ref,
                folder: { ...project.folder.ref, id: folder },
                branch,
                start,
                base,
              };
              return yield* projects.createCopy(project, worktree).pipe(
                Effect.flatMap((copy) =>
                  attach(copy.projectId).pipe(
                    Effect.onError(() => projects.removeCopy(copy)),
                    Effect.as(copy.projectId),
                  ),
                ),
                Effect.onError(() => removeFolder(worktree, true)),
              );
            }, Effect.uninterruptible);

            return yield* isRemoteBase(base)
              ? Effect.flatMap(track("Update", updating), (opened) => track("Create", create(opened)))
              : track("Create", Effect.flatMap(opening, create));
          },
          Effect.catchTag("SettingsBlocked", () => new RepositoryFailed({ message: SETTINGS_BLOCKED })),
        ),
        nameBranch: Effect.fn("Worktrees.nameBranch")(
          function* (copyId, name) {
            const copy = yield* store.findCopy(copyId);
            if (Option.isNone(copy)) return;
            const { folder, branch } = copy.value;
            const opened = yield* repositories.open(folder);
            if (Option.isNone(opened)) return;
            const { driver, repository } = opened.value;
            const named = branchFor(name);
            const names = [named, `${named}-${shortBranchName(branch)}`];
            yield* exclusively(
              repository.id,
              Effect.gen(function* () {
                const renamed = yield* driver.renameUnpublishedBranch(repository, branch, names);
                if (Option.isSome(renamed)) yield* store.setBranch(copyId, renamed.value);
              }).pipe(Effect.uninterruptible),
            );
          },
          Effect.ignoreCause({ log: true }),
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
