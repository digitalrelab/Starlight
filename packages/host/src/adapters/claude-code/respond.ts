import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { ToolResultBlockParam } from "@anthropic-ai/sdk/resources";
import { SubagentId } from "@starlight/contracts";
import {
  type AgentSessionInput,
  type AgentTurnEvent,
  AgentTurnFailed,
  type AgentTurnInput,
  type AgentWorkspace,
} from "@starlight/core";
import { Deferred, Effect, Exit, Option, Queue, Stream } from "effect";
import { startedBy, toolErrorOf } from "#adapters/agent.ts";
import type { Pool } from "./pool.ts";
import { turnFailureOf } from "./result.ts";
import type { Session, SessionMessage } from "./session.ts";
import { actionOf, STEPLESS_TOOLS, webLookupOf } from "./actions.ts";
import { SUBAGENT_TASK } from "./subagents.ts";
import { toolNameOf } from "./tools.ts";

interface ToolUse {
  readonly id: string;
  readonly name: string;
  readonly input: unknown;
}

const startedEventOf = (
  { id, name, input }: ToolUse,
  subagentId: string | undefined,
  workspace: Option.Option<AgentWorkspace>,
): AgentTurnEvent => {
  const step = { id, ...startedBy(subagentId) };
  const lookup = webLookupOf(name, input);
  if (Option.isSome(lookup)) return { _tag: "WebLookupStarted", ...step, lookup: lookup.value };
  const action = Option.flatMap(workspace, ({ directory }) => actionOf(name, input, directory));
  if (Option.isSome(action)) return { _tag: "ActionStarted", ...step, action: action.value };
  return { _tag: "ToolStarted", ...step, name: toolNameOf(name), input };
};

const toSystemEvent = (
  message: Extract<SDKMessage, { readonly type: "system" }>,
): AgentTurnEvent | undefined => {
  switch (message.subtype) {
    case "init":
      return { _tag: "SessionOpened", session: message.session_id };
    case "task_started":
      if (message.task_type !== SUBAGENT_TASK || message.skip_transcript) return undefined;
      return {
        _tag: "SubagentStarted",
        id: SubagentId.make(message.task_id),
        title: message.description,
        ...startedBy(message.parent_task_id),
      };
    case "task_updated":
      return message.patch.is_backgrounded
        ? { _tag: "SubagentBackgrounded", id: SubagentId.make(message.task_id) }
        : undefined;
    case "task_notification": {
      if (message.skip_transcript) return undefined;
      const finished = { _tag: "SubagentFinished", id: SubagentId.make(message.task_id) } as const;
      return message.status === "completed"
        ? { ...finished, status: "done", report: message.summary.trim() }
        : { ...finished, status: message.status };
    }
    case "compact_boundary":
      return { _tag: "Compaction", status: "done" };
    case "status":
      if (message.status === "compacting") return { _tag: "Compaction", status: "running" };
      return message.compact_result === "failed" ? { _tag: "Compaction", status: "failed" } : undefined;
    default:
      return undefined;
  }
};

const toStreamedEvent = ({
  event,
  parent_tool_use_id: parentToolUseId,
}: Extract<SDKMessage, { readonly type: "stream_event" }>): AgentTurnEvent | undefined => {
  if (parentToolUseId !== null) return undefined;
  if (event.type === "content_block_start" && event.content_block.type === "thinking") {
    return { _tag: "ThinkingStarted" };
  }
  if (event.type !== "content_block_delta") return undefined;
  if (event.delta.type === "text_delta") return { _tag: "TextAppended", text: event.delta.text };
  if (event.delta.type === "thinking_delta") return { _tag: "ThinkingAppended", text: event.delta.thinking };
  return undefined;
};

const measuredEventsOf = (
  {
    parent_tool_use_id: parentToolUseId,
    message: { usage },
  }: Extract<SDKMessage, { readonly type: "assistant" }>,
  limit: number | undefined,
): ReadonlyArray<AgentTurnEvent> => {
  const tokens =
    usage.input_tokens +
    (usage.cache_read_input_tokens ?? 0) +
    (usage.cache_creation_input_tokens ?? 0) +
    usage.output_tokens;
  if (parentToolUseId !== null || tokens === 0) return [];
  return [{ _tag: "ContextMeasured", tokens, ...(limit === undefined ? {} : { limit }) }];
};

const TOOL_USE_ERROR = /^<tool_use_error>([\s\S]*)<\/tool_use_error>$/;

const errorOf = (result: ToolResultBlockParam["content"] = []) => {
  const texts =
    typeof result === "string"
      ? [result]
      : result.flatMap((part) => (part.type === "text" ? [part.text] : []));
  return toolErrorOf(texts).replace(TOOL_USE_ERROR, "$1");
};

const toEvents = (
  message: SessionMessage,
  workspace: Option.Option<AgentWorkspace>,
  claude: Session,
): Stream.Stream<AgentTurnEvent, AgentTurnFailed> => {
  if (message.type === "steer_received") {
    return Stream.succeed({ _tag: "MessageReceived", id: message.id });
  }
  if (message.type === "tool_running") return Stream.succeed({ _tag: "ToolRunning", id: message.id });
  if (message.type === "compaction_measured") {
    const { before, after } = message;
    return Stream.succeed({ _tag: "CompactionMeasured", tokens: { before, after } });
  }
  if (message.type === "system" || message.type === "stream_event") {
    const event = message.type === "system" ? toSystemEvent(message) : toStreamedEvent(message);
    return event ? Stream.succeed(event) : Stream.empty;
  }
  if (message.type === "assistant") {
    return Stream.fromIterable([
      ...measuredEventsOf(message, claude.contextLimit),
      ...message.message.content.flatMap((block): Array<AgentTurnEvent> => {
        if (block.type === "thinking" && message.parent_tool_use_id === null) {
          return [{ _tag: "ThinkingFinished" }];
        }
        return block.type === "tool_use" && !STEPLESS_TOOLS.includes(block.name)
          ? [startedEventOf(block, message.agent_id, workspace)]
          : [];
      }),
    ]);
  }
  if (message.type === "user") {
    const { content } = message.message;
    return Stream.fromIterable(
      typeof content === "string"
        ? []
        : content.flatMap((block): Array<AgentTurnEvent> => {
            if (block.type !== "tool_result") return [];
            const { tool_use_id: id, is_error: failed = false, content: result } = block;
            const error = failed ? errorOf(result) : null;
            return [{ _tag: "ToolFinished", id, failed, error, edits: claude.takeEdits(id) }];
          }),
    );
  }
  if (message.type !== "result" || (message.subtype === "success" && !message.is_error)) return Stream.empty;
  return Stream.fail(turnFailureOf(message));
};

const converse = (
  pool: Pool,
  { session, workspace, wantsSuggestion }: AgentSessionInput,
  start: (claude: Session) => Stream.Stream<SessionMessage, AgentTurnFailed>,
): Stream.Stream<AgentTurnEvent, AgentTurnFailed> =>
  Stream.unwrap(
    Effect.gen(function* () {
      const claude = yield* Effect.tryPromise({
        try: (signal) => pool.acquire(Option.getOrUndefined(session), workspace, wantsSuggestion, signal),
        catch: AgentTurnFailed.from,
      });
      return start(claude).pipe(
        Stream.flatMap((message) => toEvents(message, workspace, claude)),
        Stream.onExit((exit) =>
          Effect.sync(() => (Exit.isSuccess(exit) ? pool.park(claude) : pool.stop(claude))),
        ),
      );
    }),
  );

export const respond = (pool: Pool) => (input: AgentTurnInput) =>
  converse(pool, input, (claude) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const { turnId, prompt, model, toolkit, workspace, nextSteer } = input;
        const replying = yield* Deferred.make<void>();
        const running = yield* Queue.unbounded<SessionMessage>();
        yield* Deferred.await(replying).pipe(
          Effect.andThen(
            Effect.forever(
              Effect.flatMap(nextSteer, (message) => Effect.promise(() => claude.steer(message))),
            ),
          ),
          Effect.forkScoped,
        );
        return Stream.fromAsyncIterable(
          claude.turn(turnId, prompt, model, toolkit, workspace, (id) =>
            Queue.offerUnsafe(running, { type: "tool_running", id }),
          ),
          AgentTurnFailed.from,
        ).pipe(
          Stream.tap(() => Deferred.succeed(replying, undefined)),
          Stream.merge(Stream.fromQueue(running), { haltStrategy: "left" }),
        );
      }),
    ),
  );

export const compact = (pool: Pool) => (input: AgentSessionInput) =>
  converse(pool, input, (claude) =>
    Stream.fromAsyncIterable(
      claude.compact(input.model, input.toolkit, input.workspace),
      AgentTurnFailed.from,
    ),
  );
