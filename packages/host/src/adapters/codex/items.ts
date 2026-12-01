import type { StartedStep } from "@starlight/contracts";
import type { AgentTurnEvent } from "@starlight/core";
import { toolErrorOf } from "#adapters/agent.ts";
import { commandAction, editAction, editsOf, webLookupOf } from "./actions.ts";
import type { Notification } from "./protocol.ts";

const IMAGE_LIMIT_REACHED = "You've reached your Codex image limit.";

const IMAGE_FAILED = "Codex couldn't generate this image.";

type ItemOf<Method extends Notification["method"]> = Extract<
  Notification,
  { readonly method: Method; readonly params: { readonly item: unknown } }
>["params"]["item"];

export const startedEventOf = (
  item: ItemOf<"item/started">,
  step: StartedStep,
): AgentTurnEvent | undefined => {
  switch (item.type) {
    case "dynamicToolCall":
      return { _tag: "ToolStarted", ...step, name: item.tool, input: item.arguments };
    case "imageGeneration":
      return { _tag: "ImageStarted", id: item.id };
    case "webSearch":
      return { _tag: "WebLookupStarted", ...step, lookup: webLookupOf(null) };
    case "commandExecution":
      return { _tag: "ActionStarted", ...step, action: commandAction(item.command, item.cwd) };
    case "fileChange":
      return { _tag: "ActionStarted", ...step, action: editAction(item.changes) };
    default:
      return undefined;
  }
};

type StepItem = Extract<
  ItemOf<"item/completed">,
  { readonly type: "commandExecution" | "dynamicToolCall" | "fileChange" }
>;

const errorOf = (item: StepItem) => {
  switch (item.type) {
    case "commandExecution":
      return toolErrorOf([
        ...(item.exitCode === null ? [] : [`Exit code ${item.exitCode}`]),
        item.aggregatedOutput ?? "",
      ]);
    case "dynamicToolCall":
      return toolErrorOf((item.contentItems ?? []).map(({ text = "" }) => text));
    case "fileChange":
      return null;
  }
};

export const finishedEventOf = (item: ItemOf<"item/completed">): AgentTurnEvent | undefined => {
  const { id } = item;
  switch (item.type) {
    case "agentMessage":
    case "contextCompaction":
    case "reasoning":
    case "collabAgentToolCall":
      return undefined;
    case "webSearch":
      return { _tag: "WebLookupFinished", id, lookup: webLookupOf(item.action) };
    case "imageGeneration": {
      if (item.result) return { _tag: "ImageGenerated", id, content: Buffer.from(item.result, "base64") };
      const limited = item.failure?.type === "usageLimitExceeded";
      return { _tag: "ImageFailed", id, message: limited ? IMAGE_LIMIT_REACHED : IMAGE_FAILED };
    }
    default: {
      const refused = item.type === "dynamicToolCall" && item.success === false;
      const failed = item.status !== "completed" || refused;
      const edits = item.type === "fileChange" && !failed ? editsOf(item.changes) : [];
      return { _tag: "ToolFinished", id, failed, error: failed ? errorOf(item) : null, edits };
    }
  }
};
