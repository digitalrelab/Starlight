import { Context, Effect, Layer } from "effect";
import type { AgentToolkit } from "#ports.ts";
import { FILE_INSTRUCTIONS, makeFileTools } from "./file-tools.ts";
import { GIT_COMMAND_INSTRUCTIONS, GIT_INSTRUCTIONS, makeGitTools } from "./git-tools.ts";
import { type AgentChat, text } from "./tool.ts";

const READ_INSTRUCTIONS = "You can't change the project's files, run commands or change anything in Git.";

const EDIT_INSTRUCTIONS =
  "You can also change the project's files with your own tools and run commands. Some changes and commands need the user's OK. If the user refuses one, don't try to do the same thing another way: ask what they want instead.";

const instructionsFor = ({ canEdit }: AgentChat) =>
  [
    FILE_INSTRUCTIONS,
    GIT_INSTRUCTIONS,
    ...(canEdit ? [EDIT_INSTRUCTIONS, GIT_COMMAND_INSTRUCTIONS] : [READ_INSTRUCTIONS]),
  ].join(" ");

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
          instructions: instructionsFor(chat),
          tools: definitions,
          call: (name, input) =>
            byName.get(name)?.call(chat, input) ?? Effect.succeed(text(`Unknown tool: ${name}`, true)),
          title: (name, input) => byName.get(name)?.title(chat, input) ?? Effect.succeedNone,
        }),
      });
    }),
  );
}
