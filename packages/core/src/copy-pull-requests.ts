import type { ProjectId } from "@starlight/contracts";
import { Context, Effect, Layer, PubSub, Stream } from "effect";
import { type CopyPullRequest, CopyPullRequestStore } from "./ports.ts";

export class CopyPullRequests extends Context.Service<
  CopyPullRequests,
  {
    readonly list: (copy: ProjectId) => Effect.Effect<ReadonlyArray<CopyPullRequest>>;
    readonly record: (copy: ProjectId, pullRequests: ReadonlyArray<CopyPullRequest>) => Effect.Effect<void>;
    readonly changes: (copy: ProjectId) => Stream.Stream<ProjectId>;
  }
>()("@starlight/core/CopyPullRequests") {
  static readonly layer = Layer.effect(CopyPullRequests)(
    Effect.gen(function* () {
      const store = yield* CopyPullRequestStore;
      const changes = yield* PubSub.unbounded<ProjectId>();

      return CopyPullRequests.of({
        list: store.list,
        record: Effect.fn("CopyPullRequests.record")(function* (copy, pullRequests) {
          if (pullRequests.length === 0) return;
          if (yield* store.save(copy, pullRequests)) yield* PubSub.publish(changes, copy);
        }),
        changes: (copy) => Stream.filter(Stream.fromPubSub(changes), (changed) => changed === copy),
      });
    }),
  );
}
