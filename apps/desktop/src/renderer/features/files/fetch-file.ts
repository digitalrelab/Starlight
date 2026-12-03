import type { FileId, FileSource } from "@starlight/client";
import { useStarlight } from "#renderer/lib/context.ts";
import { fileUrl } from "#shared/files.ts";
import { LARGEST_RENDITION_SIZE, needsRendition, renditionUrl } from "#shared/renditions.ts";

const fetchOk = async (url: string, init?: RequestInit) => {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(response.statusText);
  return response;
};

export const fetchFile = ({ token }: FileSource, init?: RequestInit) => fetchOk(fileUrl(token), init);

export const fetchBlob = async (source: FileSource) => (await fetchFile(source)).blob();

export const fetchPicture = async ({ token }: FileSource, name: string) =>
  (await fetchOk(needsRendition(name) ? renditionUrl(token, LARGEST_RENDITION_SIZE) : fileUrl(token))).blob();

export const useReadChatFile = () => {
  const { queries, queryClient } = useStarlight();
  return async (chatId: string, file: FileId) =>
    fetchBlob(await queryClient.fetchQuery(queries.chatFile(chatId, file)));
};
