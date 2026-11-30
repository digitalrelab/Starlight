import {
  type AgentActionKind,
  type AgentProviderId,
  type ChatId,
  type ChatPage,
  type EntryRef,
  linkTargetOf,
  type ProjectId,
  relativeUrlOf,
  type StepTitle,
  type StepVerb,
} from "@starlight/contracts";
import { Data, Effect, Option, Schema } from "effect";
import type { AgentStep, AgentToolResult } from "#ports.ts";

export interface AgentChat {
  readonly id: ChatId;
  readonly provider: AgentProviderId;
  readonly workingProjectId: ProjectId;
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

export const phrase = (verb: StepVerb, object: string): StepTitle => ({ _tag: "Phrase", verb, object });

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

export const unknownStep = (name: string): AgentStep => ({
  title: phrase("Use", `\`${name}\``),
  action: "Read",
});

interface ToolOptions<A> {
  readonly action?: AgentActionKind;
  readonly startsEarly?: boolean;
  readonly page?: (input: A) => ChatPage;
}

const STRICT = { onExcessProperty: "error" } as const;

export const tool = <A>(
  name: string,
  description: string,
  input: Schema.Codec<A, unknown>,
  title: StepTitle | ((chat: AgentChat, input: A) => Effect.Effect<StepTitle>),
  use: (
    chat: AgentChat,
    input: A,
    stepId: string | null,
  ) => Effect.Effect<AgentToolResult, { readonly message: string }>,
  { action = "Read", startsEarly = false, page }: ToolOptions<A> = {},
) => {
  const decode = Schema.decodeUnknownEffect(input, STRICT);
  return {
    name,
    description,
    startsEarly,
    parameters: Schema.toJsonSchemaDocument(input, STRICT).schema,
    call: (chat: AgentChat, raw: unknown, stepId: string | null) =>
      decode(raw).pipe(
        Effect.flatMap((decoded) => use(chat, decoded, stepId)),
        Effect.catch((error) => Effect.succeed(text(error.message, true))),
      ),
    step: Effect.fnUntraced(function* (chat: AgentChat, raw: unknown) {
      const decoded = yield* Effect.option(decode(raw));
      const fallback = typeof title === "function" ? unknownStep(name).title : title;
      const step: AgentStep = { title: fallback, action };
      if (Option.isNone(decoded)) return step;
      return {
        ...step,
        ...(typeof title === "function" && { title: yield* title(chat, decoded.value) }),
        ...(page && { page: page(decoded.value) }),
      };
    }),
  };
};
