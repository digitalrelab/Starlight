import type { EntryRef, Project, SourceError, SourceUnavailable } from "@starlight/contracts";
import { Context, Effect, Layer, PubSub, RcMap, Result, Stream } from "effect";
import type { SourceChange, SourceDriver } from "./ports.ts";
import { Projects } from "./projects.ts";

const resync: SourceChange = { _tag: "Resync" };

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
    readonly changes: (ref: EntryRef) => Stream.Stream<SourceChange, SourceUnavailable | SourceError>;
  }
>()("@starlight/core/SourceWatch") {
  static readonly layer = Layer.effect(SourceWatch)(
    Effect.gen(function* () {
      const projects = yield* Projects;

      const feeds = yield* RcMap.make({
        lookup: (root: EntryRef) =>
          Effect.gen(function* () {
            const driver = yield* projects.driverFor(root.source);
            const feed = yield* PubSub.unbounded<SourceChange>();
            yield* driver.watch(root.id, (change) => PubSub.publishUnsafe(feed, change));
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
