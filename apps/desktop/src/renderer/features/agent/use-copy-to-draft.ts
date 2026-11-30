import { type ChatMessage, imagesIn } from "@starlight/client";
import type { ChatDraft } from "./chat-drafts.ts";
import { useReadChatImage } from "./chat-image.ts";
import { saveDraftImages } from "./draft-images.ts";
import { toDraftText } from "./image-references.ts";
import { textOf } from "./message-text.ts";

export interface CopiedMessage {
  readonly text: string;
  readonly imageIds: ReadonlyArray<string>;
}

export const useCopyToDraft = (chatId: string) => {
  const readImage = useReadChatImage(chatId);
  return async (parts: ChatMessage["parts"], draft: ChatDraft): Promise<CopiedMessage> => {
    const images = await Promise.all(imagesIn(parts).map(({ file }) => readImage(file)));
    const imageIds = await saveDraftImages(draft, images);
    return { text: toDraftText(textOf(parts), imageIds), imageIds };
  };
};
