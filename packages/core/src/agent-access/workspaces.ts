import { type Chat, LocalSource } from "@starlight/contracts";
import { Context, Deferred, Effect, Layer, Option, type Scope } from "effect";
import type { AgentWorkspace } from "#ports.ts";
import { Projects } from "#projects.ts";
import { Approvals } from "./approvals.ts";

export class AgentWorkspaces extends Context.Service<
  AgentWorkspaces,
  { readonly open: (chat: Chat) => Effect.Effect<Option.Option<AgentWorkspace>, never, Scope.Scope> }
>()("@starlight/core/AgentWorkspaces") {
  static readonly layer = Layer.effect(AgentWorkspaces)(
    Effect.gen(function* () {
      const approvals = yield* Approvals;
      const projects = yield* Projects;

      const foldersOf = Effect.fnUntraced(
        function* ({ workingProjectId }: Chat) {
          const { mounts } = yield* projects.get(workingProjectId);
          const located = yield* Effect.forEach(
            mounts.filter(({ root }) => root.source === LocalSource),
            ({ root }) => Effect.option(projects.locateDirectory(workingProjectId, root)),
          );
          return [...new Set(located.flatMap(Option.toArray).map(({ directory }) => directory.id))];
        },
        Effect.orElseSucceed(() => []),
      );

      return AgentWorkspaces.of({
        open: Effect.fn("AgentWorkspaces.open")(function* (chat) {
          const access = yield* approvals.access;
          const folders = access === "read" ? [] : yield* foldersOf(chat);
          const [directory] = folders;
          if (directory === undefined) return Option.none();
          const closed = yield* Effect.acquireRelease(Deferred.make<boolean>(), (ended) =>
            Deferred.succeed(ended, false),
          );
          return Option.some({
            directory,
            folders,
            unrestricted: access === "full",
            approve: (action, stepId) =>
              Effect.flatMap(Deferred.isDone(closed), (done) =>
                done
                  ? Effect.succeed(false)
                  : Effect.raceFirst(approvals.request(chat.id, action, stepId), Deferred.await(closed)),
              ),
          });
        }),
      });
    }),
  );
}
