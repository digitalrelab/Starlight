import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { type AgentTurnEvent, AgentTurnFailed, type AgentTurnInput } from "@starlight/core";
import { Effect, Exit, Option, Stream } from "effect";
import type { Pool } from "./pool.ts";
import { toolNameOf } from "./tools.ts";

const toEvents = (message: SDKMessage): Stream.Stream<AgentTurnEvent, AgentTurnFailed> => {
  if ("parent_tool_use_id" in message && message.parent_tool_use_id !== null) return Stream.empty;
  if (message.type === "stream_event") {
    return message.event.type === "content_block_delta" && message.event.delta.type === "text_delta"
      ? Stream.succeed({ _tag: "TextDelta", text: message.event.delta.text })
      : Stream.empty;
  }
  if (message.type === "assistant") {
    return Stream.fromIterable(
      message.message.content.flatMap((block): Array<AgentTurnEvent> =>
        block.type === "tool_use"
          ? [{ _tag: "ToolStarted", id: block.id, name: toolNameOf(block.name), input: block.input }]
          : [],
      ),
    );
  }
  if (message.type === "user") {
    const { content } = message.message;
    return Stream.fromIterable(
      typeof content === "string"
        ? []
        : content.flatMap((block): Array<AgentTurnEvent> =>
            block.type === "tool_result"
              ? [{ _tag: "ToolFinished", id: block.tool_use_id, failed: block.is_error === true }]
              : [],
          ),
    );
  }
  if (message.type !== "result") return Stream.empty;
  if (message.subtype === "success" && !message.is_error) {
    return Stream.succeed({ _tag: "Completed", session: Option.some(message.session_id) });
  }
  const reason = message.subtype === "success" ? message.result : message.errors.join("\n");
  return Stream.fail(new AgentTurnFailed({ message: reason || "Claude Code could not reply." }));
};

export const respond =
  (pool: Pool) =>
  ({ prompt, session, model, toolkit }: AgentTurnInput): Stream.Stream<AgentTurnEvent, AgentTurnFailed> =>
    Stream.unwrap(
      Effect.map(
        Effect.tryPromise({
          try: () => pool.acquire(Option.getOrUndefined(session)),
          catch: AgentTurnFailed.from,
        }),
        (claude) =>
          Stream.fromAsyncIterable(claude.turn(prompt, model, toolkit), AgentTurnFailed.from).pipe(
            Stream.flatMap(toEvents),
            Stream.onExit((exit) =>
              Effect.sync(() => (Exit.isSuccess(exit) ? pool.park(claude) : claude.close())),
            ),
          ),
      ),
    );
