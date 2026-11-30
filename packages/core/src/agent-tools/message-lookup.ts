import { type ChatId, type ChatMessage, imagesIn } from "@starlight/contracts";
import { Effect } from "effect";
import { ChatImages } from "#chat-images.ts";
import type { AgentToolResult } from "#ports.ts";
import { ToolFailed } from "./tool.ts";

export const findMessage = (messages: ReadonlyArray<ChatMessage>, number: number) =>
  Effect.mapError(
    Effect.fromNullishOr(messages[number - 1]),
    () => new ToolFailed({ message: "There's no message with this number." }),
  );

export const makeImageViewer = Effect.gen(function* () {
  const images = yield* ChatImages;

  return Effect.fnUntraced(function* (chatId: ChatId, { parts }: ChatMessage, number: number) {
    const stored = imagesIn(parts)[number - 1];
    if (!stored) return yield* new ToolFailed({ message: "This message has no image with this number." });
    const content = yield* images.readForAgent(chatId, stored.file);
    return { content: [content], failed: content._tag !== "Image" } satisfies AgentToolResult;
  });
});
