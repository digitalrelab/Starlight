import type { AgentContent, AgentImage, AgentToolkit, AgentToolResult } from "@starlight/core";
import { Effect } from "effect";
import type { Answerer } from "./app-server.ts";

const dataUrlOf = ({ mediaType, data }: AgentImage) => `data:${mediaType};base64,${data}`;

export const inputOf = (item: AgentContent) =>
  item._tag === "Text"
    ? { type: "text", text: item.text, text_elements: [] }
    : { type: "image", url: dataUrlOf(item) };

const toResponse = ({ content, failed }: AgentToolResult) => ({
  success: !failed,
  contentItems: content.map((item) =>
    item._tag === "Text"
      ? { type: "inputText", text: item.text }
      : { type: "inputImage", imageUrl: dataUrlOf(item) },
  ),
});

export const dynamicToolsOf = ({ tools }: AgentToolkit) =>
  tools.map(({ name, description, parameters }) => ({
    type: "function",
    name,
    description,
    inputSchema: parameters,
  }));

export const answerToolCalls =
  (threadId: string, { call }: AgentToolkit): Answerer =>
  ({ method, params }) => {
    if (method !== "item/tool/call" || params.threadId !== threadId) return undefined;
    return Effect.runPromise(call(params.tool, params.arguments, params.callId)).then(toResponse);
  };
