import type { FileSource } from "@starlight/client";
import { fileUrl } from "#shared/files.ts";

export const fetchFile = async ({ token }: FileSource, init?: RequestInit) => {
  const response = await fetch(fileUrl(token), init);
  if (!response.ok) throw new Error(response.statusText);
  return response;
};

export const fetchBlob = async (source: FileSource) => (await fetchFile(source)).blob();
