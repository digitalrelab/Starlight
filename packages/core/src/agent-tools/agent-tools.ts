import { Context, Effect, Fiber, FiberSet, Layer, Option, type Scope } from "effect";
import type { AgentToolkit, AgentToolResult } from "#ports.ts";
import { makeCloudflareTools } from "./cloudflare-tools.ts";
import { makeFileTools } from "./file-tools.ts";
import { makeGitTools } from "./git-tools.ts";
import { makeProcessTools } from "./process-tools.ts";
import { makeSecretTools } from "./secret-tools.ts";
import { type AgentChat, phrase, text } from "./tool.ts";

export class AgentTools extends Context.Service<
  AgentTools,
  { readonly forChat: (chat: AgentChat) => Effect.Effect<AgentToolkit, never, Scope.Scope> }
>()("@starlight/core/AgentTools") {
  static readonly layer = Layer.effect(AgentTools)(
    Effect.gen(function* () {
      const onDemandTools = new Set(yield* makeCloudflareTools);
      const tools = [
        ...(yield* makeFileTools),
        ...(yield* makeGitTools),
        ...(yield* makeProcessTools),
        ...(yield* makeSecretTools),
        ...onDemandTools,
      ];

      const byName = new Map(tools.map((candidate) => [candidate.name, candidate]));

      const definitions = tools.map((each) => ({
        name: each.name,
        description: each.description,
        parameters: each.parameters,
        onDemand: onDemandTools.has(each),
      }));

      return AgentTools.of({
        forChat: Effect.fnUntraced(function* (chat) {
          const calls = yield* FiberSet.make<AgentToolResult>();
          return {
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
                title: Option.getOrElse(title, () => phrase("Use", `\`${name}\``)),
                action: found?.action ?? "Read",
              }));
            },
          };
        }),
      });
    }),
  );
}
