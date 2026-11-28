import {
  type ChatRepository,
  type DirectoryError,
  type EntryId,
  type EntryRef,
  type KnownRepository,
  mountNameOf,
  type ProjectId,
  type ProjectNotFound,
  type Repository,
  type RepositoryHead,
  type RepositoryId,
  type RepositoryOption,
  type RepositoryStatus,
  type SourceId,
  type TrustedRepository,
} from "@starlight/contracts";
import { Array as Arr, Context, Duration, Effect, Layer, Option, PubSub, RcMap, Stream } from "effect";
import { IgnoreRules } from "./ignore-rules.ts";
import {
  AuditLog,
  type Commit,
  CurrentActor,
  type FoundChange,
  type FoundChanges,
  type LocatedRepository,
  RepositoryDrivers,
  RepositoryFailed,
  repositoryGone,
  RepositoryTrustStore,
  resync,
  type SourceChange,
  type SourceDriver,
} from "./ports.ts";
import { locationIn, Projects } from "./projects.ts";
import { SourceWatch } from "./source-watch.ts";

const CHANGE_LIMIT = 500;
const OPTION_CONCURRENCY = 8;
const MIN_REST = Duration.millis(500);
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

export interface OpenedRepository {
  readonly name: string;
  readonly folder: EntryRef;
  readonly contains: (ref: EntryRef) => boolean;
  readonly refOf: (path: string) => EntryRef;
  readonly head: Effect.Effect<RepositoryHead | null>;
  readonly changes: (limit: number) => Effect.Effect<FoundChanges, RepositoryFailed>;
  readonly diff: (ref: EntryRef, commit: string | null) => Effect.Effect<string, RepositoryFailed>;
  readonly log: (ref: EntryRef, limit: number) => Effect.Effect<ReadonlyArray<Commit>, RepositoryFailed>;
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
    readonly known: Effect.Effect<ReadonlyArray<KnownRepository>>;
    readonly trust: (repository: TrustedRepository) => Effect.Effect<void, never, CurrentActor>;
    readonly distrust: (id: RepositoryId) => Effect.Effect<void, never, CurrentActor>;
  }
>()("@starlight/core/Repositories") {
  static readonly layer = Layer.effect(Repositories)(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const drivers = yield* RepositoryDrivers;
      const store = yield* RepositoryTrustStore;
      const rules = yield* IgnoreRules;
      const sourceWatch = yield* SourceWatch;
      const audit = yield* AuditLog;
      const trustChanges = yield* PubSub.unbounded<RepositoryId>();

      const recordDecision = Effect.fnUntraced(function* (action: string, id: RepositoryId) {
        yield* audit.record({ actor: yield* CurrentActor, action, target: id });
        yield* PubSub.publish(trustChanges, id);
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
          const decisions = yield* PubSub.subscribe(trustChanges);
          const driver = yield* projects.driverFor(source);
          const repositories = yield* Effect.fromNullishOr(drivers.get(source)).pipe(Effect.orDie);

          const stateWhen = (status: Effect.Effect<CheckoutStatus>): Effect.Effect<CheckoutState> =>
            Effect.all({
              head: repositories.head(repository),
              status: Effect.flatMap(store.has(repository.id), (trusted) =>
                trusted ? status : Effect.succeed<CheckoutStatus>({ _tag: "Untrusted" }),
              ),
            });
          const checking = Effect.succeed<CheckoutStatus>({ _tag: "Checking" });
          const checked = repositories.changes(repository, scope, CHANGE_LIMIT).pipe(
            Effect.map((found): CheckoutStatus => ({ _tag: "Checked", ...found })),
            Effect.catch(({ message }) => Effect.succeed<CheckoutStatus>({ _tag: "Failed", message })),
          );

          const touched = Stream.filter(
            Stream.merge(follow({ source, id: scope }), follow({ source, id: repository.commonDir })),
            affects(driver, repository),
          );
          const decided = Stream.filter(Stream.fromSubscription(decisions), (id) => id === repository.id);

          yield* decided.pipe(
            Stream.prepend([repository.id]),
            Stream.switchMap(() =>
              Stream.concat(Stream.fromEffect(stateWhen(checking)), refreshed(touched, stateWhen(checked))),
            ),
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
        const find = repositories
          ? Effect.flatMap(rules.matcher, (ignores) =>
              repositories.find(
                directory.id,
                (root) =>
                  !inMount(root) || !driver.trail(mount.root.id, root).some(({ name }) => ignores(name)),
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
        return { project, mount, driver, source, repositories, find, describe };
      });

      const optionAt = (projectId: ProjectId, folder: EntryRef) =>
        Effect.gen(function* () {
          const { source, find, describe } = yield* locate(projectId, folder);
          const found = yield* find;
          if (Option.isNone(found)) return Option.none<RepositoryOption>();
          const { id, name, root, scope } = describe(found.value);
          const trusted = yield* store.has(id);
          return Option.some<RepositoryOption>({ id, name, root, folder: { source, id: scope }, trusted });
        }).pipe(Effect.orElseSucceed(() => Option.none<RepositoryOption>()));

      return Repositories.of({
        watch: (projectId, requested) =>
          Stream.unwrap(
            Effect.gen(function* () {
              const { project, mount, driver, source, find, describe } = yield* locate(projectId, requested);

              const targetOf = (entry: FoundChange["entry"]) => {
                if (entry?.kind !== "file" && entry?.kind !== "directory") return null;
                const target = { ref: { source, id: entry.id }, kind: entry.kind };
                return { ...target, location: locationIn(project, driver, target) };
              };

              const observe = (repository: LocatedRepository) => {
                const { scope, ...described } = describe(repository);
                return Stream.unwrap(
                  Effect.map(RcMap.get(checkouts, { source, scope, repository }), Stream.fromPubSub),
                ).pipe(
                  Stream.map(({ head, status }): Repository => ({
                    ...described,
                    head,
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

              return refreshed(follow(mount.root), find).pipe(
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
          const trusted = yield* store.list;
          const folders = [...mounts, ...trusted].map(({ root }) => root);
          const found = yield* Effect.forEach(folders, (folder) => optionAt(projectId, folder), {
            concurrency: OPTION_CONCURRENCY,
          });
          return Arr.dedupeWith(
            Arr.getSomes(found),
            (a, b) => a.folder.source === b.folder.source && a.folder.id === b.folder.id,
          );
        }),
        open: Effect.fn("Repositories.open")(function* (projectId, { id, folder }) {
          const { driver, source, repositories, find, describe } = yield* locate(projectId, folder);
          const found = yield* find;
          if (!repositories || Option.isNone(found) || found.value.id !== id) return yield* repositoryGone();
          const repository = found.value;
          const { name, scope } = describe(repository);
          const whenTrusted = <A>(use: Effect.Effect<A, RepositoryFailed>) =>
            Effect.flatMap(store.has(id), (trusted) =>
              trusted
                ? use
                : Effect.fail(
                    new RepositoryFailed({
                      message:
                        "Git is off for this repository. The user can turn it on in Settings › Repositories.",
                    }),
                  ),
            );
          return {
            name,
            folder: { source, id: scope },
            contains: (ref) => ref.source === source && driver.contains(scope, ref.id),
            refOf: (path) => ({ source, id: driver.resolve(repository.root, path) }),
            head: repositories.head(repository),
            changes: (limit) => whenTrusted(repositories.changes(repository, scope, limit)),
            diff: (ref, commit) => whenTrusted(repositories.diff(repository, ref.id, commit)),
            log: (ref, limit) => whenTrusted(repositories.log(repository, ref.id, limit)),
          };
        }),
        known: Effect.gen(function* () {
          const trusted = yield* store.list;
          const folders = (yield* projects.list).flatMap(({ id, mounts }) =>
            mounts.map(({ root }) => ({ projectId: id, root })),
          );
          const found = yield* Effect.forEach(folders, ({ projectId, root }) => optionAt(projectId, root), {
            concurrency: OPTION_CONCURRENCY,
          });
          return Arr.dedupeWith(
            [...trusted.map((repository) => ({ ...repository, trusted: true })), ...Arr.getSomes(found)],
            (a, b) => a.id === b.id,
          ).sort((a, b) => a.name.localeCompare(b.name) || a.root.id.localeCompare(b.root.id));
        }).pipe(Effect.withSpan("Repositories.known")),
        trust: Effect.fn("Repositories.trust")(function* (repository) {
          yield* store.add(repository);
          yield* recordDecision("TrustRepository", repository.id);
        }),
        distrust: Effect.fn("Repositories.distrust")(function* (id) {
          yield* store.remove(id);
          yield* recordDecision("DistrustRepository", id);
        }),
      });
    }),
  );
}
