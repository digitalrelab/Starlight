import type { EntryRef, Project, SourceUnavailable } from "@starlight/contracts";
import {
  Context,
  Deferred,
  type Duration,
  Effect,
  Layer,
  Option,
  PubSub,
  RcMap,
  Result,
  Stream,
} from "effect";
import { keepRunning } from "./keep-running.ts";
import { resync, type SourceChange, type SourceDriver } from "./ports.ts";
import { Projects, statIfExists } from "./projects.ts";

const PRESENCE_INTERVAL: Duration.Input = "5 seconds";

const hostOf = (driver: SourceDriver, ref: EntryRef, projects: ReadonlyArray<Project>) =>
  projects
    .flatMap(({ mounts }) => mounts)
    .reduce(
      (host, { root }) => (root.source === ref.source && driver.contains(root.id, host.id) ? root : host),
      ref,
    );

const within =
  (driver: SourceDriver, ref: EntryRef) =>
  (change: SourceChange): Result.Result<SourceChange, void> => {
    if (change._tag === "Resync") return Result.succeed(change);
    const directories = change.directories.filter((id) => driver.contains(ref.id, id));
    return directories.length === 0 ? Result.failVoid : Result.succeed({ _tag: "Changed", directories });
  };

export class SourceWatch extends Context.Service<
  SourceWatch,
  {
    readonly changes: (ref: EntryRef) => Stream.Stream<SourceChange, SourceUnavailable>;
  }
>()("@starlight/core/SourceWatch") {
  static readonly layer = Layer.effect(SourceWatch)(
    Effect.gen(function* () {
      const projects = yield* Projects;

      const watchWhilePresent = Effect.fnUntraced(function* (
        driver: SourceDriver,
        root: EntryRef,
        feed: PubSub.PubSub<SourceChange>,
        ready: Deferred.Deferred<void>,
      ) {
        const found = yield* statIfExists(driver, root);
        if (Option.isNone(found)) {
          yield* Deferred.succeed(ready, undefined);
          return yield* Effect.sleep(PRESENCE_INTERVAL);
        }
        const activity = yield* PubSub.subscribe(feed);
        yield* driver.watch(root.id, (change) => PubSub.publishUnsafe(feed, change));
        if (!(yield* Deferred.succeed(ready, undefined))) yield* PubSub.publish(feed, resync);
        yield* Stream.merge(Stream.tick(PRESENCE_INTERVAL), Stream.fromSubscription(activity)).pipe(
          Stream.buffer({ capacity: 1, strategy: "sliding" }),
          Stream.mapEffect(() => statIfExists(driver, root)),
          Stream.takeUntil((current) => !Option.exists(current, ({ key }) => key === found.value.key)),
          Stream.runDrain,
        );
        yield* PubSub.publish(feed, resync);
      }, Effect.scoped);

      const feeds = yield* RcMap.make({
        lookup: (root: EntryRef) =>
          Effect.gen(function* () {
            const driver = yield* projects.driverFor(root.source);
            const feed = yield* PubSub.unbounded<SourceChange>();
            const ready = yield* Deferred.make<void>();
            yield* keepRunning(`Watching ${root.id}`, () =>
              watchWhilePresent(driver, root, feed, ready).pipe(
                Effect.tapCause(() => Deferred.succeed(ready, undefined)),
                Effect.forever,
              ),
            ).pipe(Effect.forkScoped);
            yield* Deferred.await(ready);
            return feed;
          }),
      });

      return SourceWatch.of({
        changes: (ref) =>
          Stream.unwrap(
            Effect.gen(function* () {
              const driver = yield* projects.driverFor(ref.source);
              const feed = yield* RcMap.get(feeds, hostOf(driver, ref, yield* projects.list));
              const subscription = yield* PubSub.subscribe(feed);
              return Stream.fromSubscription(subscription).pipe(
                Stream.filterMap(within(driver, ref)),
                Stream.prepend([resync]),
              );
            }),
          ),
      });
    }),
  );
}
