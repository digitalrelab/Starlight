import {
  type AgentActionKind,
  type ChatId,
  type EntryRef,
  linkTargetOf,
  type ProjectId,
  relativeUrlOf,
} from "@starlight/contracts";
import { Data, Effect, type Option, Schema } from "effect";
import type { AgentToolResult } from "#ports.ts";

export interface AgentChat {
  readonly id: ChatId;
  readonly workingProjectId: ProjectId;
  readonly separate: boolean;
  readonly directory: Option.Option<string>;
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

export const refOfLink = <E>(
  link: string,
  resolvePath: (path: string) => Effect.Effect<EntryRef, E>,
): Effect.Effect<EntryRef, E | ToolFailed> => {
  const target = linkTargetOf(link);
  switch (target?._tag) {
    case "Entry":
      return Effect.succeed(target.ref);
    case "Path":
      return resolvePath(target.path);
    default:
      return Effect.fail(new ToolFailed({ message: `Not a link to a file or folder: ${link}` }));
  }
};

const STRICT = { onExcessProperty: "error" } as const;

export const tool = <A>(
  name: string,
  description: string,
  input: Schema.Codec<A, unknown>,
  title: (chat: AgentChat, input: A) => Effect.Effect<string>,
  use: (
    chat: AgentChat,
    input: A,
    stepId: string | null,
  ) => Effect.Effect<AgentToolResult, { readonly message: string }>,
  action: AgentActionKind = "Read",
) => {
  const decode = Schema.decodeUnknownEffect(input, STRICT);
  return {
    name,
    description,
    action,
    parameters: Schema.toJsonSchemaDocument(input, STRICT).schema,
    call: (chat: AgentChat, raw: unknown, stepId: string | null) =>
      decode(raw).pipe(
        Effect.flatMap((decoded) => use(chat, decoded, stepId)),
        Effect.catch((error) => Effect.succeed(text(error.message, true))),
      ),
    title: (chat: AgentChat, raw: unknown) =>
      decode(raw).pipe(
        Effect.flatMap((decoded) => title(chat, decoded)),
        Effect.option,
      ),
  };
};
