import type { FileId, FileSource } from "@starlight/client";
import { useStarlight } from "#renderer/lib/context.ts";
import { fileUrl } from "#shared/files.ts";

export const fetchFile = async ({ token }: FileSource, init?: RequestInit) => {
  const response = await fetch(fileUrl(token), init);
  if (!response.ok) throw new Error(response.statusText);
  return response;
};

export const fetchBlob = async (source: FileSource) => (await fetchFile(source)).blob();

export const useReadChatFile = () => {
  const { queries, queryClient } = useStarlight();
  return async (chatId: string, file: FileId) =>
    fetchBlob(await queryClient.fetchQuery(queries.chatFile(chatId, file)));
};
