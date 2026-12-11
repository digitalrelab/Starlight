import { Context, Effect, Fiber, FiberSet, Layer, Option, type Scope } from "effect";
import type { AgentToolkit, AgentToolResult } from "#ports.ts";
import { StepEndings } from "#step-endings.ts";
import { makeChatTools } from "./chat-tools.ts";
import { makeCloudflareTools } from "./cloudflare-tools.ts";
import { makeFileTools } from "./file-tools.ts";
import { makeGitTools } from "./git-tools.ts";
import { makeMcpTools } from "./mcp-tools.ts";
import { makeMessageTools } from "./message-tools.ts";
import { pageTools, startPageTool } from "./page-tools.ts";
import { makeProcessTools } from "./process-tools.ts";
import { makeSecretTools } from "./secret-tools.ts";
import { type AgentChat, text, type Tool, unnamedStep } from "./tool.ts";

const definitionOf = (each: Tool, onDemand: boolean) => ({
  name: each.name,
  description: each.description,
  parameters: each.parameters,
  onDemand,
});

export class AgentTools extends Context.Service<
  AgentTools,
  {
    readonly forChat: (chat: AgentChat) => Effect.Effect<Omit<AgentToolkit, "ask">, never, Scope.Scope>;
  }
>()("@starlight/core/AgentTools") {
  static readonly layer = Layer.effect(AgentTools)(
    Effect.gen(function* () {
      const stepEndings = yield* StepEndings;
      const mcpTools = yield* makeMcpTools;
      const onDemandTools = new Set([
        ...(yield* makeCloudflareTools),
        ...(yield* makeMessageTools),
        ...pageTools,
      ]);
      const tools = [
        ...(yield* makeFileTools),
        ...(yield* makeChatTools),
        ...(yield* makeGitTools),
        ...(yield* makeProcessTools),
        ...(yield* makeSecretTools),
        startPageTool,
        ...onDemandTools,
      ];

      const definitions = tools.map((each) => definitionOf(each, onDemandTools.has(each)));

      return AgentTools.of({
        forChat: Effect.fnUntraced(function* (chat) {
          const calls = yield* FiberSet.make<AgentToolResult>();
          const connected = yield* mcpTools.connected;
          const byName = new Map([...tools, ...connected].map((each) => [each.name, each]));
          return {
            tools: [...definitions, ...connected.map((each) => definitionOf(each, true))],
            call: (name, input, step) => {
              const found = byName.get(name);
              if (!found)
                return Effect.succeed(
                  Option.getOrElse(mcpTools.disconnected(name), () => text(`Unknown tool: ${name}`, true)),
                );
              return Effect.acquireUseRelease(
                FiberSet.run(calls, found.call(chat, input, step)),
                (running) =>
                  Effect.onInterrupt(Fiber.join(running), () => stepEndings.record(chat.id, step, "stopped")),
                Fiber.interrupt,
              );
            },
            step: (name, input) => byName.get(name)?.step(chat, input) ?? Effect.succeed(unnamedStep(name)),
          };
        }),
      });
    }),
  );
}
