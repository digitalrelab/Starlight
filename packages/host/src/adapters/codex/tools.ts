import type { AgentToolkit, AgentToolResult } from "@starlight/core";
import { Effect } from "effect";
import type { Answerer } from "./app-server.ts";

const toResponse = ({ content, failed }: AgentToolResult) => ({
  success: !failed,
  contentItems: content.map((item) =>
    item._tag === "Text"
      ? { type: "inputText", text: item.text }
      : { type: "inputImage", imageUrl: `data:${item.mediaType};base64,${item.data}` },
  ),
});

export const threadTools = ({ instructions, tools }: AgentToolkit) => ({
  developerInstructions: instructions,
  dynamicTools: tools.map(({ name, description, parameters }) => ({
    type: "function",
    name,
    description,
    inputSchema: parameters,
  })),
});

export const answerToolCalls =
  (threadId: string, { call }: AgentToolkit): Answerer =>
  ({ method, params }) => {
    if (method !== "item/tool/call" || params.threadId !== threadId) return undefined;
    return Effect.runPromise(call(params.tool, params.arguments, params.callId)).then(toResponse);
  };
