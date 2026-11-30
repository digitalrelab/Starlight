import {
  type AgentActionKind,
  type AgentProviderId,
  type ChatId,
  type EntryRef,
  linkTargetOf,
  type ProjectId,
  relativeUrlOf,
  type StepTitle,
  type StepVerb,
} from "@starlight/contracts";
import { markdownLink } from "@starlight/markdown-syntax";
import { Data, Effect, type Option, Schema } from "effect";
import type { TurnPages } from "#chat-pages.ts";
import type { AgentStep, AgentToolResult } from "#ports.ts";

export interface AgentChat {
  readonly id: ChatId;
  readonly provider: AgentProviderId;
  readonly workingProjectId: ProjectId;
  readonly directory: Option.Option<string>;
  readonly pages: TurnPages;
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

export const phrase = (verb: StepVerb, object: string): StepTitle => ({ _tag: "Phrase", verb, object });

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

type Use<A> = (
  chat: AgentChat,
  input: A,
  stepId: string | null,
) => Effect.Effect<AgentToolResult, { readonly message: string }>;

const define = <A>(
  name: string,
  description: string,
  input: Schema.Codec<A, unknown>,
  use: Use<A>,
  stepOf: (chat: AgentChat, input: A) => Effect.Effect<AgentStep | null>,
  fallback: AgentStep | null,
) => {
  const decode = Schema.decodeUnknownEffect(input, STRICT);
  return {
    name,
    description,
    parameters: Schema.toJsonSchemaDocument(input, STRICT).schema,
    call: (chat: AgentChat, raw: unknown, stepId: string | null) =>
      decode(raw).pipe(
        Effect.flatMap((decoded) => use(chat, decoded, stepId)),
        Effect.catch((error) => Effect.succeed(text(error.message, true))),
      ),
    step: (chat: AgentChat, raw: unknown) =>
      decode(raw).pipe(
        Effect.flatMap((decoded) => stepOf(chat, decoded)),
        Effect.orElseSucceed(() => fallback),
      ),
  };
};

export const unnamedStep = (name: string, action: AgentActionKind = "Read"): AgentStep => ({
  _tag: "Tool",
  title: phrase("Use", `\`${name}\``),
  action,
});

export const tool = <A>(
  name: string,
  description: string,
  input: Schema.Codec<A, unknown>,
  title: (chat: AgentChat, input: A) => Effect.Effect<StepTitle>,
  use: Use<A>,
  action: AgentActionKind = "Read",
) =>
  define(
    name,
    description,
    input,
    use,
    (chat, decoded) =>
      Effect.map(title(chat, decoded), (shown): AgentStep => ({ _tag: "Tool", title: shown, action })),
    unnamedStep(name, action),
  );

export const quietTool = <A>(
  name: string,
  description: string,
  input: Schema.Codec<A, unknown>,
  use: Use<A>,
  stepOf: (input: A) => AgentStep | null = () => null,
) => define(name, description, input, use, (_chat, decoded) => Effect.succeed(stepOf(decoded)), null);
