import type { FileId } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { fileUrl } from "#shared/files.ts";

export const CHAT_IMAGE = "Image";
export const IMAGE_UNAVAILABLE = "Can’t open this image";

interface Props {
  readonly chatId: string;
  readonly imageId: FileId;
}

export const ChatImageStage = ({ chatId, imageId }: Props) => {
  const { queries } = useStarlight();
  const { data: source, isError } = useQuery(queries.chatImage(chatId, imageId));
  const [broken, setBroken] = useState(false);
  if (isError || broken) return <Notice kind="image">{IMAGE_UNAVAILABLE}</Notice>;
  return source ? (
    <img
      src={fileUrl(source.token)}
      alt={CHAT_IMAGE}
      draggable={false}
      onError={() => setBroken(true)}
      className="absolute inset-0 size-full object-scale-down"
    />
  ) : null;
};
