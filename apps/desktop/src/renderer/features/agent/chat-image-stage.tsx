import type { FileId } from "@starlight/client";
import type { ComponentProps } from "react";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { CHAT_IMAGE, IMAGE_UNAVAILABLE, useChatImage } from "./chat-image.ts";
import { chatImageProps } from "./chat-image-target.ts";

interface StagedImageProps extends ComponentProps<"img"> {
  readonly url: string;
  readonly label: string;
}

export const StagedImage = ({ url, label, ...props }: StagedImageProps) => (
  <img {...props} src={url} alt={label} className="absolute inset-0 size-full object-scale-down" />
);

interface Props {
  readonly chatId: string;
  readonly projectId: string;
  readonly imageId: FileId;
}

export const ChatImageStage = ({ chatId, projectId, imageId }: Props) => {
  const { url, unavailable, onError } = useChatImage(chatId, imageId);
  if (unavailable) return <Notice kind="image">{IMAGE_UNAVAILABLE}</Notice>;
  return url ? (
    <StagedImage
      {...chatImageProps({ chatId, projectId, file: imageId })}
      url={url}
      label={CHAT_IMAGE}
      onError={onError}
    />
  ) : null;
};
