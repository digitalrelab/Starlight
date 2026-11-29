import type { FileId, ImageState } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { fetchFile } from "#renderer/features/files/fetch-file.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { fileUrl } from "#shared/files.ts";

export const CHAT_IMAGE = "Image";
export const IMAGE_UNAVAILABLE = "Can’t open this image";
export const SQUARE = { width: 1, height: 1 };

export type RenderImage = (state: ImageState) => ReactNode;

export const useChatImage = (chatId: string, imageId: FileId | null) => {
  const { queries } = useStarlight();
  const { data: source, isError } = useQuery(queries.chatImage(chatId, imageId));
  const [broken, setBroken] = useState(false);
  return {
    url: source && fileUrl(source.token),
    dimensions: source?.dimensions,
    unavailable: isError || broken,
    onError: () => setBroken(true),
  };
};

export const useReadChatImage = (chatId: string) => {
  const { queries, queryClient } = useStarlight();
  return async (imageId: FileId) => {
    const source = await queryClient.fetchQuery(queries.chatImage(chatId, imageId));
    return (await fetchFile(source)).blob();
  };
};
