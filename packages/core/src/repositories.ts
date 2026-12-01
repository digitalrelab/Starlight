import {
  compareNames,
  type EntryId,
  type EntryRef,
  type FileDiff,
  type GitSetting,
  type Project,
  type ProjectId,
  type ProjectNotFound,
  type ProjectRepository,
  type Repository,
  type RepositoryHead,
  type RepositoryId,
  type RepositorySettings,
  type RepositoryStatus,
  type SourceId,
  type SourceUnavailable,
} from "@starlight/contracts";
import {
  Array as Arr,
  Context,
  type Duration,
  Effect,
  Layer,
  Option,
  PubSub,
  RcMap,
  Result,
  Stream,
} from "effect";
import { IgnoreRules } from "./ignore-rules.ts";
import { keepRunning } from "./keep-running.ts";
import {
  AuditLog,
  type Commit,
  type CopyHistory,
  CurrentActor,
  type FoundChange,
  type FoundChanges,
  type FoundComparison,
  type GitError,
  GitSettingStore,
  type LocatedRepository,
  type RepositoryDriver,
  RepositoryDrivers,
  resync,
  type SourceChange,
  type SourceDriver,
} from "./ports.ts";
import { locationIn, ownerOf, Projects } from "./projects.ts";
import { refreshed } from "./refreshed.ts";
import { SourceWatch } from "./source-watch.ts";

const CHANGE_LIMIT = 500;
const SEARCH_DEPTH = 2;
const FOLDER_LIMIT = 200;
const REPOSITORY_LIMIT = 200;
const FIND_CONCURRENCY = 8;
const IDLE: Duration.Input = "30 seconds";

type CheckoutStatus =
  | Exclude<RepositoryStatus, { readonly _tag: "Checked" }>
  | ({ readonly _tag: "Checked" } & FoundChanges);

interface CheckoutState {
  readonly head: RepositoryHead | null;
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

interface WatchedCheckout extends FoundRepository {
  readonly project: Project;
  readonly driver: SourceDriver;
  readonly state: CheckoutState;
}

export interface OpenedRepository {
  readonly driver: RepositoryDriver;
  readonly repository: LocatedRepository;
  readonly allowed: ReadonlyArray<GitSetting>;
}

export interface ReadableRepository extends ProjectRepository {
  readonly gitDirectory: EntryId;
  readonly contains: (ref: EntryRef) => boolean;
  readonly refOf: (path: string) => EntryRef;
  readonly head: Effect.Effect<RepositoryHead | null>;
  readonly updates: Stream.Stream<unknown, SourceUnavailable>;
  readonly changes: (limit: number) => Effect.Effect<FoundChanges, GitError>;
  readonly compare: (history: CopyHistory | null, limit: number) => Effect.Effect<FoundComparison, GitError>;
  readonly compareFile: (file: EntryRef, from: string) => Effect.Effect<FileDiff, GitError>;
  readonly diff: (ref: EntryRef, commit: string | null) => Effect.Effect<string, GitError>;
  readonly log: (ref: EntryRef, limit: number) => Effect.Effect<ReadonlyArray<Commit>, GitError>;
}

const touches = (concerns: (id: EntryId) => boolean) => (change: SourceChange) =>
  change._tag === "Resync" || change.directories.some(concerns);

const affects = (driver: SourceDriver, { commonDir, metadata }: LocatedRepository) =>
  touches((id) => !driver.contains(commonDir, id) || metadata.some((path) => driver.contains(path, id)));

export class Repositories extends Context.Service<
  Repositories,
  {
    readonly watch: (projectId: ProjectId, directory: EntryRef) => Stream.Stream<Repository | null>;
    readonly watchCommitted: (projectId: ProjectId, directory: EntryRef) => Stream.Stream<boolean | null>;
    readonly find: (
      projectId: ProjectId,
      directory: EntryRef,
    ) => Effect.Effect<Option.Option<ReadableRepository>>;
    readonly follow: (
      projectId: ProjectId,
      directory: EntryRef,
    ) => Stream.Stream<Option.Option<ReadableRepository>>;
    readonly open: (root: EntryRef) => Effect.Effect<Option.Option<OpenedRepository>>;
    readonly openEnclosing: (folder: EntryRef) => Effect.Effect<Option.Option<OpenedRepository>>;
    readonly watchHead: (folder: EntryRef) => Stream.Stream<RepositoryHead | null>;
    readonly list: (
      projectId: ProjectId,
    ) => Effect.Effect<ReadonlyArray<ReadableRepository>, ProjectNotFound>;
    readonly listSettings: Effect.Effect<ReadonlyArray<RepositorySettings>>;
    readonly allowSettings: (
      id: RepositoryId,
      settings: ReadonlyArray<GitSetting>,
    ) => Effect.Effect<void, never, CurrentActor>;
    readonly revokeSettings: (id: RepositoryId) => Effect.Effect<void, never, CurrentActor>;
    readonly settingChanges: Stream.Stream<RepositoryId>;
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

      const driversFor = Effect.fnUntraced(function* (source: SourceId) {
        const driver = yield* projects.driverFor(source);
        const repositories = yield* Effect.fromNullishOr(drivers.get(source)).pipe(Effect.orDie);
        return { driver, repositories };
      });

      const changesIn = (driver: SourceDriver, { source, scope, repository }: Checkout) => {
        const changesTo = (id: EntryId) =>
          Stream.filter(sourceWatch.changes({ source, id }), affects(driver, repository));
        return Stream.zipLatest(changesTo(scope), changesTo(repository.commonDir));
      };

      const checkouts = yield* RcMap.make({
        idleTimeToLive: IDLE,
        lookup: Effect.fnUntraced(function* (checkout: Checkout) {
          const { source, scope, repository } = checkout;
          const states = yield* PubSub.sliding<CheckoutState>({ capacity: 1, replay: 1 });
          const decisions = yield* PubSub.subscribe(settingChanges);
          const { driver, repositories } = yield* driversFor(source);

          const stateWith = (
            check: (allowed: ReadonlyArray<GitSetting>) => Effect.Effect<CheckoutStatus>,
          ): Effect.Effect<CheckoutState> =>
            Effect.flatMap(store.allowed(repository.id), (allowed) =>
              Effect.all({
                head: repositories.head(repository),
                status: check(allowed),
              }),
            );
          const checking = stateWith(() => Effect.succeed({ _tag: "Checking" }));
          const checked = stateWith((allowed) =>
            repositories.changes(repository, allowed, scope, CHANGE_LIMIT).pipe(
              Effect.map((found): CheckoutStatus => ({ _tag: "Checked", ...found })),
              Effect.catchTags({
                SettingsBlocked: () => Effect.succeed<CheckoutStatus>({ _tag: "Blocked" }),
                RepositoryFailed: ({ message }) =>
                  Effect.succeed<CheckoutStatus>({ _tag: "Failed", message }),
              }),
            ),
          );

          const decided = Stream.filter(Stream.fromSubscription(decisions), (id) => id === repository.id);

          yield* decided.pipe(
            Stream.prepend([repository.id]),
            Stream.switchMap(() =>
              Stream.concat(Stream.fromEffect(checking), refreshed(changesIn(driver, checkout), checked)),
            ),
            Stream.changes,
            Stream.runForEach((state) => PubSub.publish(states, state)),
            keepRunning(`Checking ${repository.root}`),
            Effect.forkScoped,
          );
          return states;
        }),
      });

      const gitChanges = yield* RcMap.make({
        lookup: Effect.fnUntraced(function* (commonDir: EntryRef) {
          const feed = yield* PubSub.unbounded<SourceChange>();
          yield* sourceWatch.changes(commonDir).pipe(
            Stream.runForEach((change) => PubSub.publish(feed, change)),
            keepRunning(`Sharing Git changes in ${commonDir.id}`),
            Effect.forkScoped,
          );
          return feed;
        }),
      });

      const locate = Effect.fnUntraced(function* (projectId: ProjectId, requested: EntryRef) {
        const { project, driver, directory } = yield* projects.locateDirectory(projectId, requested);
        const folder = project.folder.ref.id;
        const { source } = directory;
        const repositories = drivers.get(source);
        const ignores = yield* rules.matcher;
        const inProject = (id: EntryId) => driver.contains(folder, id);
        const describe = (repository: LocatedRepository): FoundRepository => {
          const { root } = repository;
          const whole = inProject(root);
          return {
            checkout: { source, scope: whole ? root : folder, repository },
            name: driver.nameOf(root),
            limitedTo: whole ? null : project.name,
          };
        };
        const find = (from: EntryId, accepts: (root: EntryId) => boolean = () => true) =>
          repositories
            ? Effect.map(
                repositories.find(
                  from,
                  (root) =>
                    accepts(root) && (!inProject(root) || !driver.trailNames(folder, root).some(ignores)),
                ),
                Option.map(describe),
              )
            : Effect.succeedNone;
        return { driver, directory, repositories, find, ignores };
      });

      const readable = Effect.fnUntraced(function* ({
        name,
        checkout,
      }: FoundRepository): Effect.fn.Return<ReadableRepository, SourceUnavailable> {
        const { source, scope, repository } = checkout;
        const { driver, repositories } = yield* driversFor(source);
        const { id, root, commonDir } = repository;
        const withAllowed = <A>(use: (allowed: ReadonlyArray<GitSetting>) => Effect.Effect<A, GitError>) =>
          Effect.flatMap(store.allowed(id), use);
        return {
          id,
          name,
          folder: { source, id: scope },
          gitDirectory: commonDir,
          contains: (ref) => ref.source === source && driver.contains(scope, ref.id),
          refOf: (path) => ({ source, id: driver.resolve(root, path) }),
          head: repositories.head(repository),
          updates: Stream.merge(
            changesIn(driver, checkout),
            Stream.filter(Stream.fromPubSub(settingChanges), (changed) => changed === id),
          ),
          changes: (limit) =>
            withAllowed((allowed) => repositories.changes(repository, allowed, scope, limit)),
          compare: (history, limit) =>
            withAllowed((allowed) => repositories.compare(repository, allowed, scope, history, limit)),
          compareFile: (file, from) =>
            withAllowed((allowed) => repositories.compareFile(repository, allowed, file.id, from)),
          diff: (ref, commit) =>
            withAllowed((allowed) => repositories.diff(repository, allowed, ref.id, commit)),
          log: (ref, limit) => withAllowed((allowed) => repositories.log(repository, allowed, ref.id, limit)),
        };
      });

      const readableIfFound = (found: Option.Option<FoundRepository>) =>
        Effect.transposeOption(Option.map(found, readable));

      const findFrom = (projectId: ProjectId, requested: EntryRef) =>
        locate(projectId, requested).pipe(
          Effect.flatMap(({ directory, find }) => find(directory.id)),
          Effect.orElseSucceed(Option.none<FoundRepository>),
        );

      const followFrom = (projectId: ProjectId, requested: EntryRef) =>
        Stream.unwrap(
          Effect.gen(function* () {
            const project = yield* projects.get(projectId);
            const driver = yield* projects.driverFor(requested.source);
            const owner = ownerOf([project], driver, requested);
            const updates = owner
              ? refreshed(sourceWatch.changes(owner.folder.ref), findFrom(projectId, requested)).pipe(
                  Stream.changes,
                )
              : Stream.make(Option.none<FoundRepository>());
            return Stream.map(updates, (found) => ({ project, driver, found }));
          }),
        );

      const watchCheckout = (projectId: ProjectId, requested: EntryRef) =>
        followFrom(projectId, requested).pipe(
          Stream.switchMap(({ project, driver, found }) =>
            Option.match(found, {
              onNone: (): Stream.Stream<WatchedCheckout | null> => Stream.make(null),
              onSome: (repository) =>
                Stream.unwrap(Effect.map(RcMap.get(checkouts, repository.checkout), Stream.fromPubSub)).pipe(
                  Stream.map((state) => ({ ...repository, project, driver, state })),
                ),
            }),
          ),
          Stream.catch(() => Stream.make(null)),
        );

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
          return yield* Effect.forEach(found.slice(0, REPOSITORY_LIMIT), readable);
        }).pipe(Effect.orElseSucceed((): ReadonlyArray<ReadableRepository> => []));

      const openFrom = Effect.fnUntraced(function* (
        { source, id }: EntryRef,
        accepts: (root: EntryId) => boolean,
      ) {
        const driver = drivers.get(source);
        if (!driver) return Option.none();
        const found = yield* driver.find(id, accepts);
        if (Option.isNone(found)) return Option.none();
        const repository = found.value;
        return Option.some({ driver, repository, allowed: yield* store.allowed(repository.id) });
      });

      return Repositories.of({
        watch: (projectId, requested) =>
          Stream.map(watchCheckout(projectId, requested), (watched): Repository | null => {
            if (!watched) return null;
            const { checkout, name, limitedTo, project, driver, state } = watched;
            const { status } = state;

            const targetOf = (entry: FoundChange["entry"]) => {
              if (entry?.kind !== "file" && entry?.kind !== "directory") return null;
              const target = { ref: { source: checkout.source, id: entry.id }, kind: entry.kind };
              return { ...target, location: locationIn(project, driver, target) };
            };

            return {
              id: checkout.repository.id,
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
            };
          }),
        watchCommitted: (projectId, requested) =>
          watchCheckout(projectId, requested).pipe(
            Stream.map((watched) => {
              const status = watched?.state.status;
              return status?._tag === "Checked" ? status.total === 0 : null;
            }),
            Stream.changes,
          ),
        find: (projectId, requested) =>
          findFrom(projectId, requested).pipe(
            Effect.flatMap(readableIfFound),
            Effect.orElseSucceed(Option.none<ReadableRepository>),
          ),
        follow: (projectId, requested) =>
          followFrom(projectId, requested).pipe(
            Stream.mapEffect(({ found }) => readableIfFound(found)),
            Stream.catch(() => Stream.make(Option.none<ReadableRepository>())),
          ),
        open: (root) => openFrom(root, (found) => found === root.id),
        openEnclosing: (folder) => openFrom(folder, () => true),
        watchHead: (folder) =>
          Stream.unwrap(
            Effect.gen(function* () {
              const { source, id } = folder;
              const driver = yield* projects.driverFor(source);
              const repositories = drivers.get(source);
              if (!repositories) return Stream.make(null);

              const observe = Effect.fnUntraced(function* (repository: LocatedRepository) {
                const { commonDir, gitDir } = repository;
                const feed = yield* RcMap.get(gitChanges, { source, id: commonDir });
                const touched = Stream.fromSubscription(yield* PubSub.subscribe(feed)).pipe(
                  Stream.filter(touches((changed) => driver.contains(gitDir, changed))),
                  Stream.prepend([resync]),
                );
                return refreshed(touched, repositories.head(repository));
              });

              return sourceWatch.changes(folder).pipe(
                Stream.filter(({ _tag }) => _tag === "Resync"),
                Stream.mapEffect(() => repositories.find(id, (root) => root === id)),
                Stream.changes,
                Stream.switchMap(
                  Option.match({
                    onNone: (): Stream.Stream<RepositoryHead | null> => Stream.make(null),
                    onSome: (repository) => Stream.unwrap(observe(repository)),
                  }),
                ),
                Stream.changes,
              );
            }),
          ).pipe(Stream.catch(() => Stream.make(null))),
        list: Effect.fn("Repositories.list")(function* (projectId) {
          const { folder } = yield* projects.get(projectId);
          const found = yield* listIn(projectId, folder.ref);
          return found.toSorted((a, b) => compareNames(a.name, b.name));
        }),
        listSettings: Effect.gen(function* () {
          const allowed = yield* store.list;
          const listed = yield* Effect.forEach(drivers.values(), (driver) => driver.listSettings(allowed));
          return listed.flat().sort((a, b) => compareNames(a.name, b.name));
        }).pipe(Effect.withSpan("Repositories.listSettings")),
        allowSettings: Effect.fn("Repositories.allowSettings")(function* (id, settings) {
          yield* store.allow(id, settings);
          yield* recordDecision("AllowGitSettings", id, JSON.stringify({ repositoryId: id, settings }));
        }),
        revokeSettings: Effect.fn("Repositories.revokeSettings")(function* (id) {
          yield* store.revoke(id);
          yield* recordDecision("RevokeGitSettings", id, id);
        }),
        settingChanges: Stream.fromPubSub(settingChanges),
      });
    }),
  );
}
