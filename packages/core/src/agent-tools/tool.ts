import {
  type AgentActionKind,
  type AgentProviderId,
  type ChatId,
  type ChatMessage,
  type EntryRef,
  type McpServerId,
  linkTargetOf,
  type ProjectId,
  relativeUrlOf,
  type StartedStep,
  type StepTitle,
  type StepVerb,
} from "@starlight/contracts";
import { markdownLink } from "@starlight/markdown-syntax";
import { Data, Effect, type Option, Schema } from "effect";
import type { TurnPages } from "#chat-pages.ts";
import { collapseWhitespace } from "#collapse-whitespace.ts";
import type { AgentStep, AgentToolResult, McpJob } from "#ports.ts";

export interface AgentChat {
  readonly id: ChatId;
  readonly provider: AgentProviderId;
  readonly projectId: ProjectId;
  readonly workingProjectId: ProjectId;
  readonly directory: Option.Option<string>;
  readonly messages: Effect.Effect<ReadonlyArray<ChatMessage>>;
  readonly pages: TurnPages;
  readonly isReplyPending: (id: ChatId) => boolean;
  readonly generate: (server: McpServerId, jobs: ReadonlyArray<McpJob>) => Effect.Effect<void>;
}

export const Position = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));

export class ToolFailed extends Data.TaggedError("ToolFailed")<{ readonly message: string }> {}

export const text = (value: string, failed = false): AgentToolResult => ({
  content: [{ _tag: "Text", text: value }],
  failed,
});

export const plain = (value: string) => collapseWhitespace(value).replace(/[!-/:-@[-`{-~]/g, "\\$&");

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
  step: StartedStep | null,
) => Effect.Effect<AgentToolResult, { readonly message: string }>;

export const defineTool = <A>(
  name: string,
  description: string,
  input: Schema.Codec<A, unknown>,
  use: Use<A>,
  stepOf: (chat: AgentChat, input: A) => Effect.Effect<AgentStep | null> = () => Effect.succeed(null),
  fallback: AgentStep | null = null,
) => {
  const decode = Schema.decodeUnknownEffect(input, STRICT);
  return {
    name,
    description,
    parameters: Schema.toJsonSchemaDocument(input, STRICT).schema,
    call: (chat: AgentChat, raw: unknown, step: StartedStep | null) =>
      decode(raw).pipe(
        Effect.flatMap((decoded) => use(chat, decoded, step)),
        Effect.catch((error) => Effect.succeed(text(error.message, true))),
      ),
    step: (chat: AgentChat, raw: unknown) =>
      decode(raw).pipe(
        Effect.flatMap((decoded) => stepOf(chat, decoded)),
        Effect.orElseSucceed(() => fallback),
      ),
  };
};

export type Tool = ReturnType<typeof defineTool>;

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
  defineTool(
    name,
    description,
    input,
    use,
    (chat, decoded) =>
      Effect.map(title(chat, decoded), (shown): AgentStep => ({ _tag: "Tool", title: shown, action })),
    unnamedStep(name, action),
  );
