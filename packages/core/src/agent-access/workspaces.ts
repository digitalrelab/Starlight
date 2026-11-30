import { copyIdOf, LocalSource } from "@starlight/contracts";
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

      const gitDirectoriesOf = ({ workingProjectId }: ReadyChat) =>
        repositories.list(workingProjectId).pipe(
          Effect.map((found) => {
            const local = found.filter(({ folder }) => folder.source === LocalSource);
            return [...new Set(local.map(({ gitDirectory }) => gitDirectory))];
          }),
          Effect.orElseSucceed(() => []),
        );

      return AgentWorkspaces.of({
        open: Effect.fn("AgentWorkspaces.open")(function* (chat) {
          const access = yield* approvals.access;
          const folders = access === "read" ? [] : yield* foldersOf(chat);
          const [directory] = folders;
          if (directory === undefined) return Option.none();
          const gitDirectories = yield* gitDirectoriesOf(chat);
          const closed = yield* Effect.acquireRelease(Deferred.make<boolean>(), (ended) =>
            Deferred.succeed(ended, false),
          );
          const untilClosed = (approval: Effect.Effect<boolean>) =>
            Effect.flatMap(Deferred.isDone(closed), (done) =>
              done ? Effect.succeed(false) : Effect.raceFirst(approval, Deferred.await(closed)),
            );
          return Option.some({
            directory,
            folders,
            gitDirectories,
            separate: copyIdOf(chat) !== null,
            unrestricted: access === "full",
            approve: (action, stepId) => untilClosed(approvals.request(chat.id, action, stepId)),
            approveSandboxed: (command) =>
              untilClosed(approvals.requestUnprompted(chat.id, command, "SandboxedCommand")),
          });
        }),
      });
    }),
  );
}
