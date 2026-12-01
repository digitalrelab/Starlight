import { type FileId, imagesIn, type ImageState, type MessagePart } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { fetchBlob } from "#renderer/features/files/fetch-file.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { fileUrl } from "#shared/files.ts";

export const CHAT_IMAGE = "Image";
export const IMAGE_UNAVAILABLE = "Can’t open this image";

export type RenderImage = (state: ImageState) => ReactNode;

export const useChatImage = (chatId: string, imageId: FileId | null) => {
  const { queries } = useStarlight();
  const { data: source, isError } = useQuery(queries.chatFile(chatId, imageId));
  const [broken, setBroken] = useState(false);
  return {
    url: source && fileUrl(source.token),
    dimensions: source?.dimensions,
    unavailable: isError || broken,
    onError: () => setBroken(true),
  };
};

export const useReadChatImage = () => {
  const { queries, queryClient } = useStarlight();
  return async (chatId: string, imageId: FileId) =>
    fetchBlob(await queryClient.fetchQuery(queries.chatFile(chatId, imageId)));
};

export const useChatImageLoads = () => {
  const readImage = useReadChatImage();
  return (chatId: string, parts: ReadonlyArray<MessagePart>) =>
    imagesIn(parts).map(
      ({ file }) =>
        () =>
          readImage(chatId, file),
    );
};
