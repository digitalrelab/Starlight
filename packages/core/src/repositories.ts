import {
  type ChangeContents,
  type ChangeDetails,
  type EntryId,
  type EntryRef,
  type GitSetting,
  mountNameOf,
  type ProjectId,
  type ProjectNotFound,
  type ProjectRepository,
  type Repository,
  type RepositoryChange,
  type RepositoryHead,
  type RepositoryId,
  type RepositoryStatus,
  type SourceId,
} from "@starlight/contracts";
import {
  Array as Arr,
  Context,
  Duration,
  Effect,
  Layer,
  Option,
  PubSub,
  RcMap,
  Result,
  Stream,
} from "effect";
import { compareNames } from "./compare-names.ts";
import { IgnoreRules } from "./ignore-rules.ts";
import { keepRunning } from "./keep-running.ts";
import {
  AuditLog,
  type Commit,
  CurrentActor,
  type GitError,
  GitSettingStore,
  type LocatedRepository,
  type RepositoryDriver,
  RepositoryDrivers,
  type SourceChange,
  type SourceDriver,
} from "./ports.ts";
import { ownerOf, Projects } from "./projects.ts";
import { SourceWatch } from "./source-watch.ts";

const SEARCH_DEPTH = 2;
const FOLDER_LIMIT = 200;
const REPOSITORY_LIMIT = 200;
const FIND_CONCURRENCY = 8;
const MIN_REST = Duration.millis(500);
const IDLE: Duration.Input = "30 seconds";

type CheckoutStatus =
  | Exclude<RepositoryStatus, { readonly _tag: "Checked" }>
  | { readonly _tag: "Checked"; readonly changes: ReadonlyArray<RepositoryChange> };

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

interface FoundRepository {
  readonly checkout: Checkout;
  readonly name: string;
  readonly limitedTo: string | null;
}

export interface ReadableRepository extends ProjectRepository {
  readonly contains: (ref: EntryRef) => boolean;
  readonly refOf: (path: string) => EntryRef;
  readonly head: Effect.Effect<RepositoryHead | null>;
  readonly changes: Effect.Effect<ReadonlyArray<RepositoryChange>, GitError>;
  readonly diff: (ref: EntryRef, commit: string | null) => Effect.Effect<string, GitError>;
  readonly log: (ref: EntryRef, limit: number) => Effect.Effect<ReadonlyArray<Commit>, GitError>;
}

const summaryOf = (status: CheckoutStatus): RepositoryStatus =>
  status._tag === "Checked"
    ? {
        _tag: "Checked",
        total: status.changes.length,
        conflicts: status.changes.filter(({ type }) => type === "conflicted").length,
      }
    : status;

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
    readonly watchChanges: (
      projectId: ProjectId,
      directory: EntryRef,
    ) => Stream.Stream<ReadonlyArray<RepositoryChange> | null>;
    readonly watchChangeDetails: (
      projectId: ProjectId,
      directory: EntryRef,
      path: string,
    ) => Stream.Stream<ChangeDetails | null>;
    readonly list: (
      projectId: ProjectId,
    ) => Effect.Effect<ReadonlyArray<ReadableRepository>, ProjectNotFound>;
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

      const triggersFor = (driver: SourceDriver, { source, scope, repository }: Checkout) =>
        Stream.filter(
          Stream.merge(
            sourceWatch.changes({ source, id: scope }),
            sourceWatch.changes({ source, id: repository.commonDir }),
          ),
          affects(driver, repository),
        );

      const checkouts = yield* RcMap.make({
        idleTimeToLive: IDLE,
        lookup: Effect.fnUntraced(function* (checkout: Checkout) {
          const { source, scope, repository } = checkout;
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
            repositories.changes(repository, allowed, scope).pipe(
              Effect.map((changes): CheckoutStatus => ({ _tag: "Checked", changes })),
              Effect.catchTags({
                SettingsBlocked: ({ settings }) =>
                  Effect.succeed<CheckoutStatus>({ _tag: "Blocked", settings }),
                RepositoryFailed: ({ message }) =>
                  Effect.succeed<CheckoutStatus>({ _tag: "Failed", message }),
              }),
            ),
          );

          const decided = Stream.filter(Stream.fromSubscription(decisions), (id) => id === repository.id);

          yield* decided.pipe(
            Stream.prepend([repository.id]),
            Stream.switchMap(() =>
              Stream.concat(Stream.fromEffect(checking), refreshed(triggersFor(driver, checkout), checked)),
            ),
            Stream.changes,
            Stream.runForEach((state) => PubSub.publish(states, state)),
            keepRunning(`Checking ${repository.root}`),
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
        const ignores = yield* rules.matcher;
        const inMount = (id: EntryId) => driver.contains(mount.root.id, id);
        const describe = (repository: LocatedRepository): FoundRepository => {
          const { root } = repository;
          const whole = inMount(root);
          return {
            checkout: { source, scope: whole ? root : mount.root.id, repository },
            name: driver.trail(driver.parent(root), root).at(-1)?.name ?? root,
            limitedTo: whole ? null : mountNameOf(project, mount),
          };
        };
        const find = (from: EntryId, accepts: (root: EntryId) => boolean = () => true) =>
          repositories
            ? Effect.map(
                repositories.find(
                  from,
                  (root) =>
                    accepts(root) &&
                    (!inMount(root) || !driver.trail(mount.root.id, root).some(({ name }) => ignores(name))),
                ),
                Option.map(describe),
              )
            : Effect.succeedNone;
        return { driver, directory, repositories, find, ignores };
      });

      const readable = (
        driver: SourceDriver,
        repositories: RepositoryDriver,
        { name, checkout: { source, scope, repository } }: FoundRepository,
      ): ReadableRepository => {
        const { id, root } = repository;
        const withAllowed = <A>(use: (allowed: ReadonlyArray<GitSetting>) => Effect.Effect<A, GitError>) =>
          Effect.flatMap(store.allowed(id), use);
        return {
          id,
          name,
          folder: { source, id: scope },
          contains: (ref) => ref.source === source && driver.contains(scope, ref.id),
          refOf: (path) => ({ source, id: driver.resolve(root, path) }),
          head: repositories.head(repository),
          changes: withAllowed((allowed) => repositories.changes(repository, allowed, scope)),
          diff: (ref, commit) =>
            withAllowed((allowed) => repositories.diff(repository, allowed, ref.id, commit)),
          log: (ref, limit) => withAllowed((allowed) => repositories.log(repository, allowed, ref.id, limit)),
        };
      };

      const listIn = (projectId: ProjectId, folder: EntryRef) =>
        Effect.gen(function* () {
          const { driver, directory, repositories, find, ignores } = yield* locate(projectId, folder);
          if (!repositories) return [];
          const foldersIn = (parent: EntryId) =>
            driver.listFolders(parent).pipe(
              Effect.map((folders) => folders.filter(({ name }) => !ignores(name)).slice(0, FOLDER_LIMIT)),
              Effect.orElseSucceed(() => []),
            );
          const findInside = (
            parents: ReadonlyArray<EntryId>,
            depth: number,
          ): Effect.Effect<ReadonlyArray<FoundRepository>> =>
            Effect.gen(function* () {
              if (depth === 0) return [];
              const folders = yield* Effect.forEach(parents, foldersIn, { concurrency: FIND_CONCURRENCY });
              const results = yield* Effect.forEach(
                folders.flat(),
                ({ id }) =>
                  Effect.map(
                    find(id, (root) => root === id),
                    Result.fromOption(() => id),
                  ),
                { concurrency: FIND_CONCURRENCY },
              );
              const [found, others] = Arr.partition(results, (result) => result);
              return [...found, ...(yield* findInside(others, depth - 1))];
            });
          const own = Option.toArray(yield* find(directory.id));
          const belongsToOwn = ({ checkout }: FoundRepository) =>
            own.some((found) =>
              driver.contains(found.checkout.repository.commonDir, checkout.repository.commonDir),
            );
          const nested = yield* findInside([directory.id], SEARCH_DEPTH);
          const found = [...own, ...nested.filter((repository) => !belongsToOwn(repository))];
          return found
            .slice(0, REPOSITORY_LIMIT)
            .map((repository) => readable(driver, repositories, repository));
        }).pipe(Effect.orElseSucceed((): ReadonlyArray<ReadableRepository> => []));

      const follow = <A, E>(
        projectId: ProjectId,
        requested: EntryRef,
        observe: (found: FoundRepository) => Stream.Stream<A, E>,
      ) =>
        Stream.unwrap(
          Effect.gen(function* () {
            const project = yield* projects.get(projectId);
            const driver = yield* projects.driverFor(requested.source);
            const owner = ownerOf([project], driver, requested);
            if (!owner) return Stream.make(null);

            const found = locate(projectId, requested).pipe(
              Effect.flatMap(({ directory, find }) => find(directory.id)),
              Effect.orElseSucceed(Option.none<FoundRepository>),
            );

            return refreshed(sourceWatch.changes(owner.mount.root), found).pipe(
              Stream.changes,
              Stream.switchMap(
                Option.match({
                  onNone: (): Stream.Stream<A | null, E> => Stream.make(null),
                  onSome: observe,
                }),
              ),
            );
          }),
        ).pipe(
          Stream.changes,
          Stream.catch(() => Stream.make(null)),
        );

      const statesOf = (checkout: Checkout) =>
        Stream.unwrap(Effect.map(RcMap.get(checkouts, checkout), Stream.fromPubSub));

      return Repositories.of({
        watch: (projectId, requested) =>
          follow(projectId, requested, ({ checkout, name, limitedTo }) =>
            Stream.map(statesOf(checkout), ({ status, ...state }): Repository => ({
              id: checkout.repository.id,
              name,
              limitedTo,
              ...state,
              status: summaryOf(status),
            })),
          ),
        watchChanges: (projectId, requested) =>
          follow(projectId, requested, ({ checkout }) =>
            statesOf(checkout).pipe(
              Stream.filter(({ status }) => status._tag !== "Checking"),
              Stream.map(({ status }) => (status._tag === "Checked" ? status.changes : [])),
            ),
          ),
        watchChangeDetails: (projectId, requested, path) =>
          follow(projectId, requested, ({ checkout }) =>
            Stream.unwrap(
              Effect.gen(function* () {
                const { source, scope, repository } = checkout;
                const driver = yield* projects.driverFor(source);
                const repositories = yield* Effect.fromNullishOr(drivers.get(source)).pipe(Effect.orDie);
                const ref = { source, id: driver.resolve(repository.root, path) };
                if (!driver.contains(scope, ref.id)) return Stream.make(null);

                const read = Effect.gen(function* () {
                  const allowed = yield* store.allowed(repository.id);
                  const changes = yield* repositories.changes(repository, allowed, ref.id);
                  const change = changes.find((candidate) => candidate.path === path);
                  return change ? yield* repositories.contents(repository, allowed, change) : null;
                }).pipe(
                  Effect.catchTags({
                    SettingsBlocked: () => Effect.succeed(null),
                    RepositoryFailed: ({ message }) =>
                      Effect.succeed<ChangeContents>({ _tag: "Failed", message }),
                  }),
                );
                return refreshed(
                  triggersFor(driver, checkout),
                  Effect.map(read, (contents) => contents && { ref, contents }),
                );
              }),
            ),
          ),
        list: Effect.fn("Repositories.list")(function* (projectId) {
          const { mounts } = yield* projects.get(projectId);
          const found = yield* Effect.forEach(mounts, ({ root }) => listIn(projectId, root), {
            concurrency: FIND_CONCURRENCY,
          });
          return Arr.dedupeWith(
            found.flat(),
            (a, b) => a.folder.source === b.folder.source && a.folder.id === b.folder.id,
          ).sort((a, b) => compareNames(a.name, b.name));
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
