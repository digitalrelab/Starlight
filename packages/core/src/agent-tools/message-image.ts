import { type ChatId, type ChatMessage, imagesIn } from "@starlight/contracts";
import { Effect } from "effect";
import { ChatImages } from "#chat-images.ts";
import type { AgentToolResult } from "#ports.ts";
import { ToolFailed } from "./tool.ts";

export const makeImageViewer = Effect.gen(function* () {
  const images = yield* ChatImages;

  return Effect.fnUntraced(function* (chatId: ChatId, { parts }: ChatMessage, number: number) {
    const stored = imagesIn(parts)[number - 1];
    if (!stored) return yield* new ToolFailed({ message: "This message has no image with this number." });
    const content = yield* images.readForAgent(chatId, stored.file);
    return { content: [content], failed: content._tag !== "Image" } satisfies AgentToolResult;
  });
});
