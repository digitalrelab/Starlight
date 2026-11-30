import type { SDKResultMessage } from "@anthropic-ai/claude-agent-sdk";

export const STOPPED = "Claude Code stopped before replying.";

export const failureOf = (message: SDKResultMessage) =>
  (message.subtype === "success" ? message.result : message.errors.join("\n")) ||
  "Claude Code could not reply.";
