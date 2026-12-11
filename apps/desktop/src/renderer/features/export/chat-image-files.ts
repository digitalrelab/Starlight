import { useReadChatFile } from "#renderer/features/files/fetch-file.ts";
import { convertImage } from "#renderer/lib/convert-image.ts";
import type { ChatFile, ImageType } from "./export-formats.ts";

const PNG = "image/png";

export const useReadChatImage = () => {
  const readChatFile = useReadChatFile();
  return async ({ chatId, file }: ChatFile, type: ImageType) => {
    const image = await readChatFile(chatId, file);
    return image.type === type ? image : convertImage(image, { type });
  };
};

export const useCopyChatImage = () => {
  const readChatImage = useReadChatImage();
  return (chatFile: ChatFile) =>
    navigator.clipboard.write([new ClipboardItem({ [PNG]: readChatImage(chatFile, PNG) })]);
};
