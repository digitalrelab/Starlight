import type { AgentToolkit, AgentToolResult, AgentTurnEvent } from "@starlight/core";
import { Effect, Option } from "effect";
import type { Answerer, Inbound } from "./app-server.ts";

interface DynamicToolCall {
  readonly type: "dynamicToolCall";
  readonly id: string;
  readonly tool: string;
  readonly arguments: unknown;
  readonly status: "inProgress" | "completed" | "failed";
  readonly success: boolean | null;
}

const toolCallOf = (params: Inbound["params"]) => {
  const item = params["item"] as { readonly type: string } | undefined;
  return item?.type === "dynamicToolCall" ? (item as DynamicToolCall) : undefined;
};

export const toolEventOf = ({ method, params }: Inbound): AgentTurnEvent | undefined => {
  const call = toolCallOf(params);
  if (!call) return undefined;
  if (method === "item/started") {
    return { _tag: "ToolStarted", id: call.id, name: call.tool, input: call.arguments };
  }
  if (method === "item/completed") {
    return { _tag: "ToolFinished", id: call.id, failed: call.status === "failed" || call.success === false };
  }
  return undefined;
};

const toResponse = ({ content, failed }: AgentToolResult) => ({
  success: !failed,
  contentItems: content.map((item) =>
    item._tag === "Text"
      ? { type: "inputText", text: item.text }
      : { type: "inputImage", imageUrl: `data:${item.mediaType};base64,${item.data}` },
  ),
});

const UNAVAILABLE = toResponse({
  content: [{ _tag: "Text", text: "This chat can't read files." }],
  failed: true,
});

export const threadTools = (toolkit: Option.Option<AgentToolkit>) =>
  Option.match(toolkit, {
    onNone: () => ({}),
    onSome: ({ instructions, tools }) => ({
      developerInstructions: instructions,
      dynamicTools: tools.map(({ name, description, parameters }) => ({
        type: "function",
        name,
        description,
        inputSchema: parameters,
      })),
    }),
  });

export const answerToolCalls =
  (threadId: string, toolkit: Option.Option<AgentToolkit>): Answerer =>
  ({ method, params }) => {
    if (method !== "item/tool/call" || params.threadId !== threadId) return undefined;
    return Option.match(toolkit, {
      onNone: () => Promise.resolve(UNAVAILABLE),
      onSome: ({ call }) =>
        Effect.runPromise(call(String(params["tool"]), params["arguments"])).then(toResponse),
    });
  };
