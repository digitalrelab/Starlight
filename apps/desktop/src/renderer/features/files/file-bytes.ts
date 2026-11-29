import type { FileSource } from "@starlight/client";
import { queryOptions } from "@tanstack/react-query";
import { fetchFile } from "./fetch-file.ts";

export const fileBytes = (source: FileSource) =>
  queryOptions({
    queryKey: ["fileBytes", source.token],
    queryFn: async ({ signal }) => {
      const response = await fetchFile(source, { signal });
      return new Uint8Array(await response.arrayBuffer());
    },
    staleTime: Infinity,
  });
