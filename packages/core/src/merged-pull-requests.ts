import type { ProjectId } from "@starlight/contracts";
import { Context, Effect, Layer, PubSub, Stream } from "effect";
import { type MergedPullRequest, MergedPullRequestStore } from "./ports.ts";

export class MergedPullRequests extends Context.Service<
  MergedPullRequests,
  {
    readonly list: (copy: ProjectId) => Effect.Effect<ReadonlyArray<MergedPullRequest>>;
    readonly record: (copy: ProjectId, pullRequests: ReadonlyArray<MergedPullRequest>) => Effect.Effect<void>;
    readonly changes: (copy: ProjectId) => Stream.Stream<ProjectId>;
  }
>()("@starlight/core/MergedPullRequests") {
  static readonly layer = Layer.effect(MergedPullRequests)(
    Effect.gen(function* () {
      const store = yield* MergedPullRequestStore;
      const changes = yield* PubSub.unbounded<ProjectId>();

      return MergedPullRequests.of({
        list: store.list,
        record: Effect.fn("MergedPullRequests.record")(function* (copy, pullRequests) {
          if (pullRequests.length === 0) return;
          const recorded = new Set((yield* store.list(copy)).map(({ number }) => number));
          const added = pullRequests.filter(({ number }) => !recorded.has(number));
          if (added.length === 0) return;
          yield* store.add(copy, added);
          yield* PubSub.publish(changes, copy);
        }),
        changes: (copy) => Stream.filter(Stream.fromPubSub(changes), (changed) => changed === copy),
      });
    }),
  );
}
