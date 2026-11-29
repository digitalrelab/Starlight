import type { FileId } from "@starlight/client";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { CHAT_IMAGE, IMAGE_UNAVAILABLE, useChatImage } from "./chat-image.ts";

interface Props {
  readonly chatId: string;
  readonly imageId: FileId;
}

export const ChatImageStage = ({ chatId, imageId }: Props) => {
  const { url, unavailable, onError } = useChatImage(chatId, imageId);
  if (unavailable) return <Notice kind="image">{IMAGE_UNAVAILABLE}</Notice>;
  return url ? (
    <img
      src={url}
      alt={CHAT_IMAGE}
      draggable={false}
      onError={onError}
      className="absolute inset-0 size-full object-scale-down"
    />
  ) : null;
};
