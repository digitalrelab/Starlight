import {
  type DirectoryError,
  type EntryId,
  type EntryRef,
  type ProjectId,
  type Repository,
  type RepositoryHead,
  type RepositoryId,
  type SourceId,
} from "@starlight/contracts";
import { Context, type Duration, Effect, Layer, Option, PubSub, RcMap, Stream } from "effect";
import { IgnoreRules } from "./ignore-rules.ts";
import {
  AuditLog,
  CurrentActor,
  type FoundChange,
  type FoundChanges,
  type LocatedRepository,
  RepositoryDrivers,
  RepositoryTrust,
  resync,
  type SourceChange,
  type SourceDriver,
} from "./ports.ts";
import { locationIn, Projects } from "./projects.ts";
import { SourceWatch } from "./source-watch.ts";

const CHANGE_LIMIT = 500;
const COOLDOWN: Duration.Input = "500 millis";
const IDLE: Duration.Input = "30 seconds";

type CheckoutStatus =
  | { readonly _tag: "Untrusted" | "Checking" }
  | ({ readonly _tag: "Checked" } & FoundChanges)
  | { readonly _tag: "Failed"; readonly message: string };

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
  (driver: SourceDriver, { commonDir, state }: LocatedRepository) =>
  (change: SourceChange) =>
    change._tag === "Resync" ||
    change.directories.some(
      (id) => !driver.contains(commonDir, id) || state.some((path) => driver.contains(path, id)),
    );

const refreshed = <A, E, R, E2, R2>(triggers: Stream.Stream<unknown, E, R>, load: Effect.Effect<A, E2, R2>) =>
  triggers.pipe(
    Stream.buffer({ capacity: 1, strategy: "sliding" }),
    Stream.flatMap(() =>
      Stream.concat(Stream.fromEffect(load), Stream.fromEffectDrain(Effect.sleep(COOLDOWN))),
    ),
    Stream.changes,
  );

export class Repositories extends Context.Service<
  Repositories,
  {
    readonly watch: (
      projectId: ProjectId,
      directory: EntryRef,
    ) => Stream.Stream<Repository | null, DirectoryError>;
    readonly setTrusted: (id: RepositoryId, trusted: boolean) => Effect.Effect<void, never, CurrentActor>;
  }
>()("@starlight/core/Repositories") {
  static readonly layer = Layer.effect(Repositories)(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const drivers = yield* RepositoryDrivers;
      const trust = yield* RepositoryTrust;
      const rules = yield* IgnoreRules;
      const sourceWatch = yield* SourceWatch;
      const audit = yield* AuditLog;
      const trustChanges = yield* PubSub.unbounded<RepositoryId>();

      const follow = (ref: EntryRef) =>
        sourceWatch.changes(ref).pipe(Stream.catch(() => Stream.make(resync)));

      const checkouts = yield* RcMap.make({
        idleTimeToLive: IDLE,
        lookup: Effect.fnUntraced(function* ({ source, scope, repository }: Checkout) {
          const states = yield* PubSub.sliding<CheckoutState>({ capacity: 1, replay: 1 });
          const trusted = yield* PubSub.subscribe(trustChanges);
          const driver = yield* projects.driverFor(source);
          const repositories = yield* Effect.fromNullishOr(drivers.get(source)).pipe(Effect.orDie);

          const status = Effect.gen(function* (): Effect.fn.Return<CheckoutStatus> {
            if (!(yield* trust.has(repository.id))) return { _tag: "Untrusted" };
            return yield* repositories.changes(repository, scope, CHANGE_LIMIT).pipe(
              Effect.map((found): CheckoutStatus => ({ _tag: "Checked", ...found })),
              Effect.catch(({ message }) => Effect.succeed<CheckoutStatus>({ _tag: "Failed", message })),
            );
          });

          const touched = Stream.filter(
            Stream.merge(follow({ source, id: scope }), follow({ source, id: repository.commonDir })),
            affects(driver, repository),
          );
          const decided = Stream.filter(Stream.fromSubscription(trusted), (id) => id === repository.id);

          yield* PubSub.publish(states, {
            head: yield* repositories.head(repository),
            status: { _tag: "Checking" },
          });
          yield* refreshed(
            Stream.merge(touched, decided),
            Effect.all({ head: repositories.head(repository), status }),
          ).pipe(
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

              const targetOf = ({ id, kind }: FoundChange) => {
                if (kind !== "file" && kind !== "directory") return null;
                const ref = { source, id };
                return { ref, kind, location: locationIn(project, driver, { ref, kind }) };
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
                    head,
                    limitedTo: whole ? null : mount.name,
                    status:
                      status._tag === "Checked"
                        ? {
                            ...status,
                            changes: status.changes.map((change) => ({
                              path: change.path,
                              type: change.type,
                              target: targetOf(change),
                            })),
                          }
                        : status,
                  })),
                );
              };

              return refreshed(follow(mount.root), find).pipe(
                Stream.switchMap(
                  Option.match({
                    onNone: (): Stream.Stream<Repository | null, DirectoryError> => Stream.make(null),
                    onSome: observe,
                  }),
                ),
              );
            }),
          ),
        setTrusted: Effect.fn("Repositories.setTrusted")(function* (id, trusted) {
          yield* trusted ? trust.add(id) : trust.remove(id);
          yield* audit.record({
            actor: yield* CurrentActor,
            action: trusted ? "TrustRepository" : "DistrustRepository",
            target: id,
          });
          yield* PubSub.publish(trustChanges, id);
        }),
      });
    }),
  );
}
