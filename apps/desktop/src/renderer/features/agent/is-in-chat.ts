import { type ChatDetail, imagesIn } from "@starlight/client";
import type { ChatItem } from "#renderer/features/navigation/chat-links.ts";

export const isInChat = (item: ChatItem, { messages, draft, queue }: ChatDetail) => {
  switch (item._tag) {
    case "File":
      return true;
    case "Edits":
      return messages.some(({ id }) => id === item.messageId);
    case "Image":
      return [...messages, ...queue.messages, ...(draft ? [draft] : [])].some(({ parts }) =>
        imagesIn(parts).some(({ file }) => file === item.image),
      );
  }
};
