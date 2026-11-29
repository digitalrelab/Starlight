import { Context, Effect, Layer } from "effect";
import type { AgentToolkit } from "#ports.ts";
import { FILE_INSTRUCTIONS, makeFileTools } from "./file-tools.ts";
import { GIT_INSTRUCTIONS, makeGitTools } from "./git-tools.ts";
import { type AgentChat, text } from "./tool.ts";

const INSTRUCTIONS = `${FILE_INSTRUCTIONS} ${GIT_INSTRUCTIONS}`;

export class AgentTools extends Context.Service<
  AgentTools,
  { readonly forChat: (chat: AgentChat) => AgentToolkit }
>()("@starlight/core/AgentTools") {
  static readonly layer = Layer.effect(AgentTools)(
    Effect.gen(function* () {
      const tools = [...(yield* makeFileTools), ...(yield* makeGitTools)];

      const byName = new Map(tools.map((candidate) => [candidate.name, candidate]));

      const definitions = tools.map(({ name, description, parameters }) => ({
        name,
        description,
        parameters,
      }));

      return AgentTools.of({
        forChat: (chat) => ({
          instructions: INSTRUCTIONS,
          tools: definitions,
          call: (name, input) =>
            byName.get(name)?.call(chat, input) ?? Effect.succeed(text(`Unknown tool: ${name}`, true)),
          title: (name, input) => byName.get(name)?.title(chat, input) ?? Effect.succeedNone,
        }),
      });
    }),
  );
}
