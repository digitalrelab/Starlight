import { copyIdOf, type EntryId, LocalSource } from "@starlight/contracts";
import { Context, Deferred, Effect, Layer, Option, type Scope } from "effect";
import type { AgentWorkspace, ReadyChat } from "#ports.ts";
import { Projects } from "#projects.ts";
import { Repositories } from "#repositories.ts";
import { StepEndings } from "#step-endings.ts";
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
      const stepEndings = yield* StepEndings;

      const directoryOf = Effect.fnUntraced(
        function* ({ workingProjectId }: ReadyChat) {
          const { folder } = yield* projects.get(workingProjectId);
          const { directory } = yield* projects.locateDirectory(workingProjectId, folder.ref);
          return directory.source === LocalSource ? Option.some(directory.id) : Option.none();
        },
        Effect.orElseSucceed(Option.none<EntryId>),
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
          const directory = access === "read" ? Option.none() : yield* directoryOf(chat);
          if (Option.isNone(directory)) return Option.none();
          const gitDirectories = yield* gitDirectoriesOf(chat);
          const closed = yield* Effect.acquireRelease(Deferred.make<boolean>(), (ended) =>
            Deferred.succeed(ended, false),
          );
          const untilClosed = (approval: Effect.Effect<boolean>) =>
            Effect.flatMap(Deferred.isDone(closed), (done) =>
              done ? Effect.succeed(false) : Effect.raceFirst(approval, Deferred.await(closed)),
            );
          return Option.some({
            directory: directory.value,
            gitDirectories,
            separate: copyIdOf(chat) !== null,
            unrestricted: access === "full",
            approve: (action, step) =>
              Effect.onInterrupt(untilClosed(approvals.request(chat.id, action, step)), () =>
                stepEndings.record(chat.id, step, "stopped"),
              ),
            approveSandboxed: (command, step) =>
              untilClosed(approvals.requestUnprompted(chat.id, command, "SandboxedCommand", step)),
            block: (step) => Effect.as(stepEndings.record(chat.id, step, "blocked"), false),
          });
        }),
      });
    }),
  );
}
