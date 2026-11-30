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

interface Entry {
  readonly message: ChatMessage;
  readonly line: string;
}

const shortened = (text: string) => {
  const omitted = text.length - KEPT_AT_EACH_END * 2;
  return omitted > 0
    ? `${text.slice(0, KEPT_AT_EACH_END)}…[${omitted} characters left out]…${text.slice(-KEPT_AT_EACH_END)}`.toWellFormed()
    : text;
};

const takeNewest = (entries: ReadonlyArray<Entry>, enough: number) => {
  const taken: Array<Entry> = [];
  let length = 0;
  for (const entry of entries.toReversed()) {
    if (length >= enough) break;
    taken.push(entry);
    length += entry.line.length;
  }
  return taken.toReversed();
};

export const handoffOf = (messages: ReadonlyArray<ChatMessage>) => {
  const entries = messages.flatMap((message, index): Array<Entry> => {
    const text = messageText(message.parts);
    if (text === "") return [];
    const line = JSON.stringify({ message: index + 1, from: senderOf(message), text: shortened(text) });
    return [{ message, line }];
  });
  const recent = takeNewest(entries, RECENT_LENGTH);
  const earlier = entries.slice(0, entries.length - recent.length);
  const requests = takeNewest(
    earlier.filter(({ message }) => message.role === "user"),
    REQUESTS_LENGTH,
  );
  return [INTRODUCTION, ...[...requests, ...recent].map(({ line }) => line), CONTINUE].join("\n\n");
};
