import {
  type DirectoryError,
  type EntryId,
  type EntryRef,
  mountNameOf,
  type ProjectId,
  type Repository,
  type RepositoryHead,
  type RepositoryId,
  type RepositoryStatus,
  type SourceId,
  type TrustedRepository,
} from "@starlight/contracts";
import { Context, Duration, Effect, Layer, Option, PubSub, RcMap, Stream } from "effect";
import { IgnoreRules } from "./ignore-rules.ts";
import {
  AuditLog,
  CurrentActor,
  type FoundChange,
  type FoundChanges,
  type LocatedRepository,
  RepositoryDrivers,
  RepositoryTrustStore,
  resync,
  type SourceChange,
  type SourceDriver,
} from "./ports.ts";
import { locationIn, Projects } from "./projects.ts";
import { SourceWatch } from "./source-watch.ts";

const CHANGE_LIMIT = 500;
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
    readonly watch: (
      projectId: ProjectId,
      directory: EntryRef,
    ) => Stream.Stream<Repository | null, DirectoryError>;
    readonly trusted: Effect.Effect<ReadonlyArray<TrustedRepository>>;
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

      return Repositories.of({
        watch: (projectId, requested) =>
          Stream.unwrap(
            Effect.gen(function* () {
              const project = yield* projects.get(projectId);
              const { mount, driver, directory } = yield* projects.locateDirectory(projectId, requested);
              const { source } = directory;
              const repositories = drivers.get(source);
              if (!repositories) return Stream.make(null);

              const inMount = (id: EntryId) => driver.contains(mount.root.id, id);
              const find = Effect.flatMap(rules.matcher, (ignores) =>
                repositories.find(
                  directory.id,
                  (root) =>
                    !inMount(root) || !driver.trail(mount.root.id, root).some(({ name }) => ignores(name)),
                ),
              );

              const targetOf = (entry: FoundChange["entry"]) => {
                if (entry?.kind !== "file" && entry?.kind !== "directory") return null;
                const target = { ref: { source, id: entry.id }, kind: entry.kind };
                return { ...target, location: locationIn(project, driver, target) };
              };

              const observe = (repository: LocatedRepository) => {
                const { id, root } = repository;
                const whole = inMount(root);
                const scope = whole ? root : mount.root.id;
                const name = driver.trail(driver.parent(root), root).at(-1)?.name ?? root;
                return Stream.unwrap(
                  Effect.map(RcMap.get(checkouts, { source, scope, repository }), Stream.fromPubSub),
                ).pipe(
                  Stream.map(({ head, status }): Repository => ({
                    id,
                    name,
                    root: { source, id: root },
                    head,
                    limitedTo: whole ? null : mountNameOf(project, mount),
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
                    onNone: (): Stream.Stream<Repository | null, DirectoryError> => Stream.make(null),
                    onSome: observe,
                  }),
                ),
              );
            }),
          ),
        trusted: store.list,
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
