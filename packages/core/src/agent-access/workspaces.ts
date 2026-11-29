import { type Chat, LocalSource } from "@starlight/contracts";
import { Context, Deferred, Effect, Layer, Option, type Scope } from "effect";
import { type AgentWorkspace, ChatStore } from "#ports.ts";
import { Projects } from "#projects.ts";
import { Approvals } from "./approvals.ts";

export class AgentWorkspaces extends Context.Service<
  AgentWorkspaces,
  { readonly open: (chat: Chat) => Effect.Effect<Option.Option<AgentWorkspace>, never, Scope.Scope> }
>()("@starlight/core/AgentWorkspaces") {
  static readonly layer = Layer.effect(AgentWorkspaces)(
    Effect.gen(function* () {
      const approvals = yield* Approvals;
      const chats = yield* ChatStore;
      const projects = yield* Projects;

      const foldersOf = Effect.fnUntraced(
        function* ({ id, projectId }: Chat) {
          if (projectId === null) return [];
          const { mounts } = yield* projects.get(projectId);
          const repositories = yield* chats.repositories(id);
          const candidates = [...repositories.map(({ folder }) => folder), ...mounts.map(({ root }) => root)];
          const located = yield* Effect.forEach(
            candidates.filter(({ source }) => source === LocalSource),
            (folder) => Effect.option(projects.locateDirectory(projectId, folder)),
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
            approve: (action) =>
              Effect.flatMap(Deferred.isDone(closed), (done) =>
                done
                  ? Effect.succeed(false)
                  : Effect.raceFirst(approvals.request(chat.id, action), Deferred.await(closed)),
              ),
          });
        }),
      });
    }),
  );
}
