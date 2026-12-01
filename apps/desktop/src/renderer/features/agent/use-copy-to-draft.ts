import { type ChatMessage, imagesIn } from "@starlight/client";
import type { ChatDraft } from "./chat-drafts.ts";
import { useReadChatImage } from "./chat-image.ts";
import { loadDraftImages } from "./draft-images.ts";
import { toDraftText } from "./image-references.ts";
import { textOf } from "./message-text.ts";

export interface DraftContent {
  readonly text: string;
  readonly imageIds: ReadonlyArray<string>;
}

export const useCopyToDraft = (chatId: string) => {
  const readImage = useReadChatImage();
  return async (parts: ChatMessage["parts"], draft: ChatDraft): Promise<DraftContent> => {
    const loads = imagesIn(parts).map(
      ({ file }) =>
        () =>
          readImage(chatId, file),
    );
    const imageIds = await loadDraftImages(draft, loads);
    return { text: toDraftText(textOf(parts), imageIds), imageIds };
  };
};
