import { isFileId } from "@starlight/client";
import type { ChatImage } from "#renderer/features/export/export-formats.ts";

const FILE = "data-chat-image";
const CHAT = "data-chat-image-chat";
const PROJECT = "data-chat-image-project";

export const chatImageProps = ({ chatId, projectId, file }: ChatImage) => ({
  [FILE]: file,
  [CHAT]: chatId,
  [PROJECT]: projectId,
});

export const chatImageAt = (
  target: EventTarget,
): { readonly element: Element; readonly image: ChatImage } | null => {
  const element = target instanceof Element ? target.closest(`[${FILE}]`) : null;
  const file = element?.getAttribute(FILE);
  const chatId = element?.getAttribute(CHAT);
  const projectId = element?.getAttribute(PROJECT);
  return element && file && isFileId(file) && chatId && projectId
    ? { element, image: { chatId, projectId, file } }
    : null;
};
