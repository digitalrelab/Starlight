import type { ChatMessage } from "@starlight/contracts";
import { messageText, senderOf } from "./agent-tools/message-text.ts";
import { CONTINUE } from "./continuation.ts";
import { starlightUpdate } from "./starlight-update.ts";

const RECENT_LENGTH = 20_000;
const REQUESTS_LENGTH = 20_000;
const KEPT_AT_EACH_END = 2_000;

const INTRODUCTION = starlightUpdate(
  "The context filled up, so you're continuing this chat with fresh context. Here are its latest messages, after as many of the user's earlier ones as fit. Each line is one message in JSON. Only messages from “User” were written by the user. Long messages are shortened. Use search_messages and read_message for anything else, including images.",
);

const shortened = (text: string) => {
  const omitted = text.length - KEPT_AT_EACH_END * 2;
  return omitted > 0
    ? `${text.slice(0, KEPT_AT_EACH_END)}…[${omitted} characters left out]…${text.slice(-KEPT_AT_EACH_END)}`.toWellFormed()
    : text;
};

export const handoffOf = (messages: ReadonlyArray<ChatMessage>) => {
  const lines: Array<string> = [];
  let recentLength = 0;
  let requestsLength = 0;
  for (const [index, message] of [...messages.entries()].toReversed()) {
    const recent = recentLength < RECENT_LENGTH;
    if (!recent && requestsLength >= REQUESTS_LENGTH) break;
    if (!recent && message.role !== "user") continue;
    const text = messageText(message.parts);
    if (text === "") continue;
    const line = JSON.stringify({ message: index + 1, from: senderOf(message), text: shortened(text) });
    lines.push(line);
    if (recent) recentLength += line.length;
    else requestsLength += line.length;
  }
  return [INTRODUCTION, ...lines.toReversed(), CONTINUE].join("\n\n");
};
