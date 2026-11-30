import type { SDKResultMessage } from "@anthropic-ai/claude-agent-sdk";

export const STOPPED = "Claude Code stopped before replying.";

export const failureOf = (message: SDKResultMessage) =>
  (message.subtype === "success" ? message.result : message.errors.join("\n")) ||
  "Claude Code could not reply.";

const CONTEXT_FULL = "Prompt is too long";

export const CAUSE_SEPARATOR = " · ";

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
