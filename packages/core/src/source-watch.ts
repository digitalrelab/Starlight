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
  Schedule,
  Stream,
} from "effect";
import { keepRunning } from "./keep-running.ts";
import { resync, type SourceChange, type SourceDriver } from "./ports.ts";
import { contains, Projects, statIfExists } from "./projects.ts";

const PRESENCE_INTERVAL: Duration.Input = "5 seconds";
const CHANGE_BATCH = 256;

const hostOf = (driver: SourceDriver, ref: EntryRef, projects: ReadonlyArray<Project>) =>
  projects.reduce((host, { folder }) => (contains(driver, folder.ref, host) ? folder.ref : host), ref);

const within =
  (driver: SourceDriver, ref: EntryRef) =>
  (change: SourceChange): Result.Result<SourceChange, void> => {
    if (change._tag === "Resync") return Result.succeed(change);
    const directories = change.directories.filter((id) => driver.contains(ref.id, id));
    return directories.length === 0 ? Result.failVoid : Result.succeed({ _tag: "Changed", directories });
  };

const merged = (changes: ReadonlyArray<SourceChange>): SourceChange =>
  changes.some((change) => change._tag === "Resync")
    ? resync
    : {
        _tag: "Changed",
        directories: [
          ...new Set(changes.flatMap((change) => (change._tag === "Changed" ? change.directories : []))),
        ],
      };

export const coalesceChanges =
  (window: Duration.Input) =>
  <E, R>(changes: Stream.Stream<SourceChange, E, R>): Stream.Stream<SourceChange, E, R> =>
    changes.pipe(Stream.groupedWithin(CHANGE_BATCH, window), Stream.map(merged));

export class SourceWatch extends Context.Service<
  SourceWatch,
  {
    readonly changes: (ref: EntryRef) => Stream.Stream<SourceChange, SourceUnavailable>;
  }
>()("@starlight/core/SourceWatch") {
  static readonly layer = Layer.effect(SourceWatch)(
    Effect.gen(function* () {
      const projects = yield* Projects;

      const feeds = yield* RcMap.make({
        lookup: Effect.fnUntraced(function* (root: EntryRef) {
          const driver = yield* projects.driverFor(root.source);
          const feed = yield* PubSub.unbounded<SourceChange>();
          const ready = yield* Deferred.make<void>();

          const watchWhilePresent = Effect.gen(function* () {
            const found = yield* statIfExists(driver, root);
            if (Option.isNone(found)) return yield* Deferred.succeed(ready, undefined);
            const activity = yield* PubSub.subscribe(feed);
            yield* driver.watch(root.id, (change) => PubSub.publishUnsafe(feed, change));
            if (!(yield* Deferred.succeed(ready, undefined))) yield* PubSub.publish(feed, resync);
            yield* Stream.merge(Stream.tick(PRESENCE_INTERVAL), Stream.fromSubscription(activity)).pipe(
              Stream.buffer({ capacity: 1, strategy: "sliding" }),
              Stream.mapEffect(() => statIfExists(driver, root)),
              Stream.takeUntil((current) => !Option.exists(current, ({ key }) => key === found.value.key)),
              Stream.runDrain,
            );
            return yield* PubSub.publish(feed, resync);
          });

          yield* watchWhilePresent.pipe(
            Effect.scoped,
            Effect.tapCause(() => Deferred.succeed(ready, undefined)),
            Effect.repeat(Schedule.spaced(PRESENCE_INTERVAL)),
            keepRunning(`Watching ${root.id}`),
            Effect.forkScoped,
          );
          yield* Deferred.await(ready);
          return feed;
        }),
      });

      return SourceWatch.of({
        changes: (ref) =>
          Stream.unwrap(
            Effect.gen(function* () {
              const driver = yield* projects.driverFor(ref.source);
              const feed = yield* RcMap.get(feeds, hostOf(driver, ref, yield* projects.all));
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
