import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import {
  type AgentTurnEvent,
  AgentTurnFailed,
  type AgentTurnInput,
  type AgentWorkspace,
} from "@starlight/core";
import { Effect, Exit, Option, Stream } from "effect";
import type { Pool } from "./pool.ts";
import { actionOf, editsOf } from "./actions.ts";
import { toolNameOf } from "./tools.ts";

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

const toEvents = (
  message: SDKMessage,
  workspace: Option.Option<AgentWorkspace>,
): Stream.Stream<AgentTurnEvent, AgentTurnFailed> => {
  if (message.type === "system" && message.subtype === "init") {
    return Stream.succeed({ _tag: "SessionOpened", session: message.session_id });
  }
  if (message.type === "stream_event") {
    const event = toStreamedEvent(message.event);
    return event ? Stream.succeed(event) : Stream.empty;
  }
  if (message.type === "assistant") {
    return Stream.fromIterable(
      message.message.content.flatMap((block): Array<AgentTurnEvent> =>
        block.type === "tool_use"
          ? [
              Option.match(
                Option.flatMap(workspace, ({ directory }) => actionOf(block.name, block.input, directory)),
                {
                  onNone: () => ({
                    _tag: "ToolStarted",
                    id: block.id,
                    name: toolNameOf(block.name),
                    input: block.input,
                  }),
                  onSome: (action) => ({ _tag: "ActionStarted", id: block.id, action }),
                },
              ),
            ]
          : [],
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
  const reason = message.subtype === "success" ? message.result : message.errors.join("\n");
  return Stream.fail(new AgentTurnFailed({ message: reason || "Claude Code could not reply." }));
};

export const respond =
  (pool: Pool) =>
  ({
    prompt,
    session,
    model,
    toolkit,
    workspace,
  }: AgentTurnInput): Stream.Stream<AgentTurnEvent, AgentTurnFailed> =>
    Stream.unwrap(
      Effect.map(
        Effect.tryPromise({
          try: () => pool.acquire(Option.getOrUndefined(session), workspace),
          catch: AgentTurnFailed.from,
        }),
        (claude) =>
          Stream.fromAsyncIterable(claude.turn(prompt, model, toolkit, workspace), AgentTurnFailed.from).pipe(
            Stream.flatMap((message) => toEvents(message, workspace)),
            Stream.onExit((exit) =>
              Effect.sync(() => (Exit.isSuccess(exit) ? pool.park(claude) : pool.stop(claude))),
            ),
          ),
      ),
    );
