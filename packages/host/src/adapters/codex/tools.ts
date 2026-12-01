import type { AgentTool, AgentToolkit, AgentToolResult } from "@starlight/core";
import { Effect } from "effect";
import type { Answerer } from "./app-server.ts";
import { dataUrlOf } from "./content.ts";
import type { Subagents } from "./subagents.ts";

const toResponse = ({ content, failed }: AgentToolResult) => ({
  success: !failed,
  contentItems: content.map((item) =>
    item._tag === "Text"
      ? { type: "inputText", text: item.text }
      : { type: "inputImage", imageUrl: dataUrlOf(item) },
  ),
});

const toFunction = ({ name, description, parameters }: AgentTool) => ({
  type: "function",
  name,
  description,
  inputSchema: parameters,
});

const groupOf = (tools: ReadonlyArray<AgentTool>) => ({
  type: "namespace",
  name: "starlight",
  description: tools.map(({ name }) => name).join(", "),
  tools: tools.map((tool) => ({ ...toFunction(tool), deferLoading: true })),
});

export const dynamicToolsOf = ({ tools }: AgentToolkit) => {
  const onDemand = tools.filter((tool) => tool.onDemand);
  return [
    ...tools.filter((tool) => !tool.onDemand).map(toFunction),
    ...(onDemand.length === 0 ? [] : [groupOf(onDemand)]),
  ];
};

export const answerToolCalls =
  (stepOf: Subagents["stepOf"], { call }: AgentToolkit): Answerer =>
  ({ method, params }, signal) => {
    if (method !== "item/tool/call") return undefined;
    const step = stepOf(params.threadId, params.callId);
    if (!step) return undefined;
    return Effect.runPromise(call(params.tool, params.arguments, step), { signal }).then(toResponse);
  };
