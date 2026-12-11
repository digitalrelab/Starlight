import { isFileId } from "@starlight/client";
import type { ChatImage } from "#renderer/features/export/export-formats.ts";
import { type MenuTarget, menuTargetProps } from "#renderer/lib/target-menu.tsx";

export const chatImageTarget: MenuTarget<ChatImage> = {
  kind: "chat-image",
  encode: ({ chatId, projectId, file }) => new URLSearchParams({ chatId, projectId, file }).toString(),
  decode: (text) => {
    const params = new URLSearchParams(text);
    const chatId = params.get("chatId");
    const projectId = params.get("projectId");
    const file = params.get("file");
    return chatId && projectId && file && isFileId(file) ? { chatId, projectId, file } : null;
  },
};

export const chatImageProps = (image: ChatImage) => menuTargetProps(chatImageTarget, image);
