import { LocalSource } from "@starlight/contracts";
import { Context, Deferred, Effect, Layer, Option, type Scope } from "effect";
import type { AgentWorkspace, ReadyChat } from "#ports.ts";
import { Projects } from "#projects.ts";
import { Repositories } from "#repositories.ts";
import { Approvals } from "./approvals.ts";

export class AgentWorkspaces extends Context.Service<
  AgentWorkspaces,
  { readonly open: (chat: ReadyChat) => Effect.Effect<Option.Option<AgentWorkspace>, never, Scope.Scope> }
>()("@starlight/core/AgentWorkspaces") {
  static readonly layer = Layer.effect(AgentWorkspaces)(
    Effect.gen(function* () {
      const approvals = yield* Approvals;
      const projects = yield* Projects;
      const repositories = yield* Repositories;

      const foldersOf = Effect.fnUntraced(
        function* ({ workingProjectId }: ReadyChat) {
          const { mounts } = yield* projects.get(workingProjectId);
          const located = yield* Effect.forEach(
            mounts.filter(({ root }) => root.source === LocalSource),
            ({ root }) => Effect.option(projects.locateDirectory(workingProjectId, root)),
          );
          return [...new Set(located.flatMap(Option.toArray).map(({ directory }) => directory.id))];
        },
        Effect.orElseSucceed(() => []),
      );

      const hasRepository = ({ workingProjectId }: ReadyChat) =>
        repositories.list(workingProjectId).pipe(
          Effect.map((found) => found.some(({ folder }) => folder.source === LocalSource)),
          Effect.orElseSucceed(() => false),
        );

      return AgentWorkspaces.of({
        open: Effect.fn("AgentWorkspaces.open")(function* (chat) {
          const access = yield* approvals.access;
          const folders = access === "read" ? [] : yield* foldersOf(chat);
          const [directory] = folders;
          if (directory === undefined) return Option.none();
          const coding = yield* hasRepository(chat);
          const closed = yield* Effect.acquireRelease(Deferred.make<boolean>(), (ended) =>
            Deferred.succeed(ended, false),
          );
          return Option.some({
            directory,
            folders,
            coding,
            separate: chat.workingProjectId !== chat.projectId,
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
