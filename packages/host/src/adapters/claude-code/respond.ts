import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import {
  type AgentTurnEvent,
  AgentTurnFailed,
  type AgentTurnInput,
  type AgentWorkspace,
} from "@starlight/core";
import { Deferred, Effect, Exit, Option, Stream } from "effect";
import type { Pool } from "./pool.ts";
import { failureOf } from "./result.ts";
import type { SessionMessage } from "./session.ts";
import { actionOf, editsOf, TOOL_SEARCH, webLookupOf } from "./actions.ts";
import { toolNameOf } from "./tools.ts";

interface ToolUse {
  readonly id: string;
  readonly name: string;
  readonly input: unknown;
}

const startedEventOf = (
  { id, name, input }: ToolUse,
  workspace: Option.Option<AgentWorkspace>,
): AgentTurnEvent => {
  const lookup = webLookupOf(name, input);
  if (Option.isSome(lookup)) return { _tag: "WebLookupStarted", id, lookup: lookup.value };
  const action = Option.flatMap(workspace, ({ directory }) => actionOf(name, input, directory));
  if (Option.isSome(action)) return { _tag: "ActionStarted", id, action: action.value };
  return { _tag: "ToolStarted", id, name: toolNameOf(name), input };
};

const toStreamedEvent = (
  event: Extract<SDKMessage, { readonly type: "stream_event" }>["event"],
): AgentTurnEvent | undefined => {
  if (event.type === "content_block_start" && event.content_block.type === "thinking") {
    return { _tag: "ThinkingStarted" };
  }
  if (event.type !== "content_block_delta") return undefined;
  if (event.delta.type === "text_delta") return { _tag: "TextAppended", text: event.delta.text };
  if (event.delta.type === "thinking_delta") return { _tag: "ThinkingAppended", text: event.delta.thinking };
  return undefined;
};

type SystemMessage = Extract<SDKMessage, { readonly type: "system" }>;

const toSystemEvent = (message: SystemMessage): AgentTurnEvent | undefined => {
  switch (message.subtype) {
    case "init":
      return { _tag: "SessionOpened", session: message.session_id };
    case "compact_boundary":
      return { _tag: "CompactionFinished", failed: false };
    case "status":
      if (message.status === "compacting") return { _tag: "CompactionStarted" };
      return message.compact_result === "failed" ? { _tag: "CompactionFinished", failed: true } : undefined;
    default:
      return undefined;
  }
};

const toEvents = (
  message: SessionMessage,
  workspace: Option.Option<AgentWorkspace>,
): Stream.Stream<AgentTurnEvent, AgentTurnFailed> => {
  if (message.type === "steer_received") {
    return Stream.succeed({ _tag: "MessageReceived", id: message.id });
  }
  if (message.type === "overflowed") {
    return Stream.fromEffect(
      Effect.as(Effect.logWarning("Claude Code's context overflowed", message.reason), {
        _tag: "CompactionStarted",
      } as const),
    );
  }
  if (message.type === "system" || message.type === "stream_event") {
    const event = message.type === "system" ? toSystemEvent(message) : toStreamedEvent(message.event);
    return event ? Stream.succeed(event) : Stream.empty;
  }
  if (message.type === "assistant") {
    return Stream.fromIterable(
      message.message.content.flatMap((block) =>
        block.type === "tool_use" && block.name !== TOOL_SEARCH ? [startedEventOf(block, workspace)] : [],
      ),
    );
  }
  if (message.type === "user") {
    const { content } = message.message;
    return Stream.fromIterable(
      typeof content === "string"
        ? []
        : content.flatMap((block): Array<AgentTurnEvent> => {
            if (block.type !== "tool_result") return [];
            const failed = block.is_error === true;
            const edits = failed ? [] : editsOf(message.tool_use_result);
            return [{ _tag: "ToolFinished", id: block.tool_use_id, failed, edits }];
          }),
    );
  }
  if (message.type !== "result" || (message.subtype === "success" && !message.is_error)) return Stream.empty;
  return Stream.fail(new AgentTurnFailed({ message: failureOf(message) }));
};

export const respond =
  (pool: Pool) =>
  ({
    prompt,
    session,
    model,
    toolkit,
    workspace,
    nextSteer,
  }: AgentTurnInput): Stream.Stream<AgentTurnEvent, AgentTurnFailed> =>
    Stream.unwrap(
      Effect.gen(function* () {
        const claude = yield* Effect.tryPromise({
          try: () => pool.acquire(Option.getOrUndefined(session), workspace),
          catch: AgentTurnFailed.from,
        });
        const replying = yield* Deferred.make<void>();
        yield* Deferred.await(replying).pipe(
          Effect.andThen(Effect.forever(Effect.map(nextSteer, claude.steer))),
          Effect.forkScoped,
        );
        return Stream.fromAsyncIterable(
          claude.turn(prompt, model, toolkit, workspace),
          AgentTurnFailed.from,
        ).pipe(
          Stream.tap(() => Deferred.succeed(replying, undefined)),
          Stream.flatMap((message) => toEvents(message, workspace)),
          Stream.onExit((exit) =>
            Effect.sync(() => (Exit.isSuccess(exit) ? pool.park(claude) : pool.stop(claude))),
          ),
        );
      }),
    );
