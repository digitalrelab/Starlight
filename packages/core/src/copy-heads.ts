import type { EntryRef, Project, ProjectId, RepositoryHead } from "@starlight/contracts";
import { Context, Effect, FiberMap, Layer, PubSub, Stream } from "effect";
import { keepRunning } from "./keep-running.ts";
import { Projects } from "./projects.ts";
import { Repositories } from "./repositories.ts";

export class CopyHeads extends Context.Service<
  CopyHeads,
  {
    readonly get: (copy: ProjectId) => RepositoryHead | undefined;
    readonly changes: Stream.Stream<void>;
  }
>()("@starlight/core/CopyHeads") {
  static readonly layer = Layer.effect(CopyHeads)(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const repositories = yield* Repositories;
      const heads = new Map<ProjectId, RepositoryHead>();
      const changes = yield* PubSub.sliding<void>(1);
      const fibers = yield* FiberMap.make<ProjectId>();

      const follow = (copy: ProjectId, folder: EntryRef) =>
        repositories.watchHead(folder).pipe(
          Stream.runForEach((head) => {
            if (head) heads.set(copy, head);
            else heads.delete(copy);
            return PubSub.publish(changes, undefined);
          }),
          keepRunning(`Following the Git head of ${folder.id}`),
          Effect.ensuring(Effect.sync(() => heads.delete(copy))),
        );

      const apply = Effect.fnUntraced(function* (copies: ReadonlyArray<Project>) {
        const folders = new Map(
          copies.flatMap(({ id, mounts }) => mounts.map(({ root }) => [id, root] as const)),
        );
        for (const [id] of fibers) {
          if (!folders.has(id)) yield* FiberMap.remove(fibers, id);
        }
        for (const [id, folder] of folders) {
          yield* FiberMap.run(fibers, id, { onlyIfMissing: true })(follow(id, folder));
        }
      });

      yield* projects.watchCopies.pipe(
        Stream.runForEach(apply),
        keepRunning("Tracking separate copies"),
        Effect.forkScoped,
      );

      return CopyHeads.of({
        get: (copy) => heads.get(copy),
        changes: Stream.fromPubSub(changes),
      });
    }),
  );
}
