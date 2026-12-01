import type { ChatMessage } from "@starlight/client";
import type { ChatDraft } from "./chat-drafts.ts";
import { useChatImageLoads } from "./chat-image.ts";
import { loadDraftImages } from "./draft-images.ts";
import { toDraftText } from "./image-references.ts";
import { textOf } from "./message-text.ts";

export interface DraftContent {
  readonly text: string;
  readonly imageIds: ReadonlyArray<string>;
}

export const useCopyToDraft = (chatId: string) => {
  const loadsOf = useChatImageLoads();
  return async (parts: ChatMessage["parts"], draft: ChatDraft): Promise<DraftContent> => {
    const imageIds = await loadDraftImages(draft, loadsOf(chatId, parts));
    return { text: toDraftText(textOf(parts), imageIds), imageIds };
  };
};
