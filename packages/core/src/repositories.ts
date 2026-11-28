import {
  type ChatRepository,
  type DirectoryError,
  type EntryId,
  type EntryRef,
  type GitSetting,
  mountNameOf,
  type ProjectId,
  type ProjectNotFound,
  type Repository,
  type RepositoryHead,
  type RepositoryId,
  type RepositoryOption,
  type RepositoryStatus,
  type SourceId,
} from "@starlight/contracts";
import { Array as Arr, Context, Duration, Effect, Layer, Option, PubSub, RcMap, Stream } from "effect";
import { IgnoreRules } from "./ignore-rules.ts";
import {
  AuditLog,
  type Commit,
  CurrentActor,
  type FoundChange,
  type FoundChanges,
  type GitError,
  GitSettingStore,
  type LocatedRepository,
  RepositoryDrivers,
  type RepositoryFailed,
  repositoryGone,
  resync,
  type SourceChange,
  type SourceDriver,
} from "./ports.ts";
import { locationIn, Projects } from "./projects.ts";
import { SourceWatch } from "./source-watch.ts";

const CHANGE_LIMIT = 500;
const NESTED_LIMIT = 200;
const FIND_CONCURRENCY = 8;
const MIN_REST = Duration.millis(500);
const IDLE: Duration.Input = "30 seconds";

type CheckoutStatus =
  | Exclude<RepositoryStatus, { readonly _tag: "Checked" }>
  | ({ readonly _tag: "Checked" } & FoundChanges);

interface CheckoutState {
  readonly head: RepositoryHead | null;
  readonly hasAllowedSettings: boolean;
  readonly status: CheckoutStatus;
}

interface Checkout {
  readonly source: SourceId;
  readonly scope: EntryId;
  readonly repository: LocatedRepository;
}

export interface OpenedRepository {
  readonly name: string;
  readonly folder: EntryRef;
  readonly contains: (ref: EntryRef) => boolean;
  readonly refOf: (path: string) => EntryRef;
  readonly head: Effect.Effect<RepositoryHead | null>;
  readonly changes: (limit: number) => Effect.Effect<FoundChanges, GitError>;
  readonly diff: (ref: EntryRef, commit: string | null) => Effect.Effect<string, GitError>;
  readonly log: (ref: EntryRef, limit: number) => Effect.Effect<ReadonlyArray<Commit>, GitError>;
}

const affects =
  (driver: SourceDriver, { commonDir, metadata }: LocatedRepository) =>
  (change: SourceChange) =>
    change._tag === "Resync" ||
    change.directories.some(
      (id) => !driver.contains(commonDir, id) || metadata.some((path) => driver.contains(path, id)),
    );

const refreshed = <A, E, R, E2, R2>(triggers: Stream.Stream<unknown, E, R>, load: Effect.Effect<A, E2, R2>) =>
  triggers.pipe(
    Stream.buffer({ capacity: 1, strategy: "sliding" }),
    Stream.flatMap(() =>
      Stream.unwrap(
        Effect.map(Effect.timed(load), ([took, loaded]) =>
          Stream.concat(
            Stream.make(loaded),
            Stream.fromEffectDrain(Effect.sleep(Duration.max(took, MIN_REST))),
          ),
        ),
      ),
    ),
  );

export class Repositories extends Context.Service<
  Repositories,
  {
    readonly watch: (projectId: ProjectId, directory: EntryRef) => Stream.Stream<Repository | null>;
    readonly options: (
      projectId: ProjectId,
    ) => Effect.Effect<ReadonlyArray<RepositoryOption>, ProjectNotFound>;
    readonly open: (
      projectId: ProjectId,
      repository: ChatRepository,
    ) => Effect.Effect<OpenedRepository, DirectoryError | RepositoryFailed>;
    readonly allowSettings: (
      id: RepositoryId,
      settings: ReadonlyArray<GitSetting>,
    ) => Effect.Effect<void, never, CurrentActor>;
    readonly revokeSettings: (id: RepositoryId) => Effect.Effect<void, never, CurrentActor>;
  }
>()("@starlight/core/Repositories") {
  static readonly layer = Layer.effect(Repositories)(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const drivers = yield* RepositoryDrivers;
      const store = yield* GitSettingStore;
      const rules = yield* IgnoreRules;
      const sourceWatch = yield* SourceWatch;
      const audit = yield* AuditLog;
      const settingChanges = yield* PubSub.unbounded<RepositoryId>();

      const recordDecision = Effect.fnUntraced(function* (action: string, id: RepositoryId, target: string) {
        yield* audit.record({ actor: yield* CurrentActor, action, target });
        yield* PubSub.publish(settingChanges, id);
      });

      const follow = (ref: EntryRef) =>
        sourceWatch
          .changes(ref)
          .pipe(
            Stream.catch((error) =>
              Stream.fromEffect(
                Effect.as(Effect.logWarning("Repository changes aren't being followed", ref, error), resync),
              ),
            ),
          );

      const checkouts = yield* RcMap.make({
        idleTimeToLive: IDLE,
        lookup: Effect.fnUntraced(function* ({ source, scope, repository }: Checkout) {
          const states = yield* PubSub.sliding<CheckoutState>({ capacity: 1, replay: 1 });
          const decisions = yield* PubSub.subscribe(settingChanges);
          const driver = yield* projects.driverFor(source);
          const repositories = yield* Effect.fromNullishOr(drivers.get(source)).pipe(Effect.orDie);

          const stateWith = (
            check: (allowed: ReadonlyArray<GitSetting>) => Effect.Effect<CheckoutStatus>,
          ): Effect.Effect<CheckoutState> =>
            Effect.flatMap(store.allowed(repository.id), (allowed) =>
              Effect.all({
                head: repositories.head(repository),
                hasAllowedSettings: Effect.succeed(allowed.length > 0),
                status: check(allowed),
              }),
            );
          const checking = stateWith(() => Effect.succeed({ _tag: "Checking" }));
          const checked = stateWith((allowed) =>
            repositories.changes(repository, allowed, scope, CHANGE_LIMIT).pipe(
              Effect.map((found): CheckoutStatus => ({ _tag: "Checked", ...found })),
              Effect.catchTags({
                SettingsBlocked: ({ settings }) =>
                  Effect.succeed<CheckoutStatus>({ _tag: "Blocked", settings }),
                RepositoryFailed: ({ message }) =>
                  Effect.succeed<CheckoutStatus>({ _tag: "Failed", message }),
              }),
            ),
          );

          const touched = Stream.filter(
            Stream.merge(follow({ source, id: scope }), follow({ source, id: repository.commonDir })),
            affects(driver, repository),
          );
          const decided = Stream.filter(Stream.fromSubscription(decisions), (id) => id === repository.id);

          yield* decided.pipe(
            Stream.prepend([repository.id]),
            Stream.switchMap(() => Stream.concat(Stream.fromEffect(checking), refreshed(touched, checked))),
            Stream.changes,
            Stream.runForEach((state) => PubSub.publish(states, state)),
            Effect.forkScoped,
          );
          return states;
        }),
      });

      const locate = Effect.fnUntraced(function* (projectId: ProjectId, requested: EntryRef) {
        const project = yield* projects.get(projectId);
        const { mount, driver, directory } = yield* projects.locateDirectory(projectId, requested);
        const { source } = directory;
        const repositories = drivers.get(source);
        const inMount = (id: EntryId) => driver.contains(mount.root.id, id);
        const find = (from: EntryId, accepts: (root: EntryId) => boolean = () => true) =>
          repositories
            ? Effect.flatMap(rules.matcher, (ignores) =>
                repositories.find(
                  from,
                  (root) =>
                    accepts(root) &&
                    (!inMount(root) || !driver.trail(mount.root.id, root).some(({ name }) => ignores(name))),
                ),
              )
            : Effect.succeedNone;
        const describe = ({ id, root }: LocatedRepository) => {
          const whole = inMount(root);
          return {
            id,
            name: driver.trail(driver.parent(root), root).at(-1)?.name ?? root,
            root: { source, id: root },
            scope: whole ? root : mount.root.id,
            limitedTo: whole ? null : mountNameOf(project, mount),
          };
        };
        return { project, mount, driver, directory, repositories, find, describe };
      });

      const optionsIn = (projectId: ProjectId, folder: EntryRef) =>
        Effect.gen(function* () {
          const { driver, directory, find, describe } = yield* locate(projectId, folder);
          const own = yield* find(directory.id);
          const found = Option.isSome(own)
            ? [own]
            : yield* Effect.forEach(
                (yield* driver.list(directory.id))
                  .filter(({ kind }) => kind === "directory")
                  .slice(0, NESTED_LIMIT),
                ({ id }) => find(id, (root) => root === id),
                { concurrency: FIND_CONCURRENCY },
              );
          return Arr.getSomes(found).map((repository): RepositoryOption => {
            const { id, name, root, scope } = describe(repository);
            return { id, name, root, folder: { source: directory.source, id: scope } };
          });
        }).pipe(Effect.orElseSucceed((): ReadonlyArray<RepositoryOption> => []));

      return Repositories.of({
        watch: (projectId, requested) =>
          Stream.unwrap(
            Effect.gen(function* () {
              const { project, mount, driver, directory, find, describe } = yield* locate(
                projectId,
                requested,
              );
              const { source } = directory;

              const targetOf = (entry: FoundChange["entry"]) => {
                if (entry?.kind !== "file" && entry?.kind !== "directory") return null;
                const target = { ref: { source, id: entry.id }, kind: entry.kind };
                return { ...target, location: locationIn(project, driver, target) };
              };

              const observe = (repository: LocatedRepository) => {
                const { id, name, limitedTo, scope } = describe(repository);
                return Stream.unwrap(
                  Effect.map(RcMap.get(checkouts, { source, scope, repository }), Stream.fromPubSub),
                ).pipe(
                  Stream.map(({ status, ...state }): Repository => ({
                    id,
                    name,
                    limitedTo,
                    ...state,
                    status:
                      status._tag === "Checked"
                        ? {
                            ...status,
                            changes: status.changes.map(({ entry, ...change }) => ({
                              ...change,
                              target: targetOf(entry),
                            })),
                          }
                        : status,
                  })),
                );
              };

              return refreshed(follow(mount.root), find(directory.id)).pipe(
                Stream.changes,
                Stream.switchMap(
                  Option.match({
                    onNone: (): Stream.Stream<Repository | null> => Stream.make(null),
                    onSome: observe,
                  }),
                ),
              );
            }),
          ).pipe(Stream.catch(() => Stream.make(null))),
        options: Effect.fn("Repositories.options")(function* (projectId) {
          const { mounts } = yield* projects.get(projectId);
          const found = yield* Effect.forEach(mounts, ({ root }) => optionsIn(projectId, root), {
            concurrency: FIND_CONCURRENCY,
          });
          return Arr.dedupeWith(
            found.flat(),
            (a, b) => a.folder.source === b.folder.source && a.folder.id === b.folder.id,
          ).sort((a, b) => a.name.localeCompare(b.name));
        }),
        open: Effect.fn("Repositories.open")(function* (projectId, { id, folder }) {
          const { driver, directory, repositories, find, describe } = yield* locate(projectId, folder);
          const { source } = directory;
          const found = yield* find(directory.id);
          if (!repositories || Option.isNone(found) || found.value.id !== id) return yield* repositoryGone();
          const repository = found.value;
          const { name, scope } = describe(repository);
          const withAllowed = <A>(use: (allowed: ReadonlyArray<GitSetting>) => Effect.Effect<A, GitError>) =>
            Effect.flatMap(store.allowed(id), use);
          return {
            name,
            folder: { source, id: scope },
            contains: (ref) => ref.source === source && driver.contains(scope, ref.id),
            refOf: (path) => ({ source, id: driver.resolve(repository.root, path) }),
            head: repositories.head(repository),
            changes: (limit) =>
              withAllowed((allowed) => repositories.changes(repository, allowed, scope, limit)),
            diff: (ref, commit) =>
              withAllowed((allowed) => repositories.diff(repository, allowed, ref.id, commit)),
            log: (ref, limit) =>
              withAllowed((allowed) => repositories.log(repository, allowed, ref.id, limit)),
          };
        }),
        allowSettings: Effect.fn("Repositories.allowSettings")(function* (id, settings) {
          yield* store.allow(id, settings);
          yield* recordDecision("AllowGitSettings", id, JSON.stringify({ repositoryId: id, settings }));
        }),
        revokeSettings: Effect.fn("Repositories.revokeSettings")(function* (id) {
          yield* store.revoke(id);
          yield* recordDecision("RevokeGitSettings", id, id);
        }),
      });
    }),
  );
}
