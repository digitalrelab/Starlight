import { Context, Effect, Fiber, FiberSet, Layer, Option, type Scope } from "effect";
import type { AgentToolkit, AgentToolResult } from "#ports.ts";
import { FILE_INSTRUCTIONS, makeFileTools } from "./file-tools.ts";
import { GIT_COMMAND_INSTRUCTIONS, GIT_INSTRUCTIONS, makeGitTools } from "./git-tools.ts";
import { makeSecretTools, SECRET_INSTRUCTIONS } from "./secret-tools.ts";
import { type AgentChat, text } from "./tool.ts";

const READ_INSTRUCTIONS = "You can't change the project's files, run commands or change anything in Git.";

const EDIT_INSTRUCTIONS = `You can also change the project's files with your own tools and run commands. Some changes and commands need the user's OK. If the user refuses one, don't try to do the same thing another way: ask what they want instead. ${GIT_COMMAND_INSTRUCTIONS} ${SECRET_INSTRUCTIONS}`;

const SEPARATE_INSTRUCTIONS =
  "This chat works in a separate Git worktree, with its own branch, so it doesn't affect the user's copy of the project. Only change files and run commands in this chat's folders, never in the original repository or its other worktrees. The worktree doesn't have the user's uncommitted changes or ignored files, so its dependencies may need installing.";

const instructionsFor = ({ directory, separate }: AgentChat) =>
  [
    FILE_INSTRUCTIONS,
    GIT_INSTRUCTIONS,
    Option.isSome(directory) ? EDIT_INSTRUCTIONS : READ_INSTRUCTIONS,
    ...(separate ? [SEPARATE_INSTRUCTIONS] : []),
  ].join(" ");

export class AgentTools extends Context.Service<
  AgentTools,
  { readonly forChat: (chat: AgentChat) => Effect.Effect<AgentToolkit, never, Scope.Scope> }
>()("@starlight/core/AgentTools") {
  static readonly layer = Layer.effect(AgentTools)(
    Effect.gen(function* () {
      const tools = [...(yield* makeFileTools), ...(yield* makeGitTools), ...(yield* makeSecretTools)];

      const byName = new Map(tools.map((candidate) => [candidate.name, candidate]));

      const definitions = tools.map(({ name, description, parameters }) => ({
        name,
        description,
        parameters,
      }));

      return AgentTools.of({
        forChat: Effect.fnUntraced(function* (chat) {
          const calls = yield* FiberSet.make<AgentToolResult>();
          return {
            instructions: instructionsFor(chat),
            tools: definitions,
            call: (name, input, stepId) => {
              const found = byName.get(name);
              if (!found) return Effect.succeed(text(`Unknown tool: ${name}`, true));
              return Effect.acquireUseRelease(
                FiberSet.run(calls, found.call(chat, input, stepId)),
                Fiber.join,
                Fiber.interrupt,
              );
            },
            step: (name, input) => {
              const found = byName.get(name);
              return Effect.map(found?.title(chat, input) ?? Effect.succeedNone, (title) => ({
                title: Option.getOrElse(title, () => `Used \`${name}\``),
                action: found?.action ?? "Read",
              }));
            },
          };
        }),
      });
    }),
  );
}
