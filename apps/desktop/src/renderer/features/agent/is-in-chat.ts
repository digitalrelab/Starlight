import { type ChatDetail, imagesIn } from "@starlight/client";
import type { OpenedItem } from "#renderer/features/navigation/opened-item.ts";

const partsOf = ({ messages, draft, queue }: ChatDetail) =>
  [...messages, ...queue.messages, ...(draft ? [draft] : [])].flatMap(({ parts }) => parts);

export const isInChat = (item: OpenedItem, detail: ChatDetail) => {
  switch (item._tag) {
    case "File":
    case "Changes":
      return true;
    case "Edits":
      return detail.messages.some(({ id }) => id === item.messageId);
    case "Image":
      return imagesIn(partsOf(detail)).some(({ file }) => file === item.image);
    case "Page":
      return partsOf(detail).some((part) => part._tag === "Page" && part.id === item.pageId);
  }
};
