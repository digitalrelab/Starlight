import { type ChatRepository, type ProjectId, relativeUrlOf } from "@starlight/contracts";
import { Data, Effect, Schema } from "effect";
import type { AgentToolResult } from "./ports.ts";

export interface AgentChat {
  readonly projectId: ProjectId;
  readonly repositories: Effect.Effect<ReadonlyArray<ChatRepository>>;
}

export class ToolFailed extends Data.TaggedError("ToolFailed")<{ readonly message: string }> {}

export const text = (value: string, failed = false): AgentToolResult => ({
  content: [{ _tag: "Text", text: value }],
  failed,
});

export const plain = (value: string) =>
  value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[!-/:-@[-`{-~]/g, "\\$&");

export const markdownLink = (label: string, url: string) => `[${label.replace(/[[\]\\]/g, "\\$&")}](${url})`;

export const linkTo = (name: string, path: string) => markdownLink(name, relativeUrlOf(path));

const STRICT = { onExcessProperty: "error" } as const;

export const tool = <A>(
  name: string,
  description: string,
  input: Schema.Codec<A, unknown>,
  title: (chat: AgentChat, input: A) => Effect.Effect<string>,
  use: (chat: AgentChat, input: A) => Effect.Effect<AgentToolResult, { readonly message: string }>,
) => {
  const decode = Schema.decodeUnknownEffect(input, STRICT);
  return {
    name,
    description,
    parameters: Schema.toJsonSchemaDocument(input, STRICT).schema,
    call: (chat: AgentChat, raw: unknown) =>
      decode(raw).pipe(
        Effect.flatMap((decoded) => use(chat, decoded)),
        Effect.catch((error) => Effect.succeed(text(error.message, true))),
      ),
    title: (chat: AgentChat, raw: unknown) =>
      decode(raw).pipe(
        Effect.flatMap((decoded) => title(chat, decoded)),
        Effect.option,
      ),
  };
};
