import type { SDKResultMessage } from "@anthropic-ai/claude-agent-sdk";
import { AgentTurnFailed } from "@starlight/core";

export const STOPPED = "Claude Code stopped before replying.";

export const CAUSE_SEPARATOR = " · ";

const CONTEXT_FULL = "Prompt is too long";

export const failureOf = (message: SDKResultMessage) =>
  (message.subtype === "success" ? message.result : message.errors.join("\n")) ||
  "Claude Code could not reply.";

export const hasOverflowed = (message: SDKResultMessage) => {
  switch (message.terminal_reason) {
    case "rapid_refill_breaker":
      return true;
    case "prompt_too_long":
      return !failureOf(message).includes(CAUSE_SEPARATOR);
    case "blocking_limit":
      return failureOf(message) === CONTEXT_FULL;
    default:
      return false;
  }
};

export const turnFailureOf = (result: SDKResultMessage) => {
  const message = failureOf(result);
  const contextFull = hasOverflowed(result) || message.startsWith(CONTEXT_FULL);
  return new AgentTurnFailed({ message, contextFull });
};
