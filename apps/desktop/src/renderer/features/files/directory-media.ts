import type { Entry, EntryRef, Media } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export type MediaByFile = ReadonlyMap<Entry["fileId"], Media>;

const NO_MEDIA: MediaByFile = new Map();

export const byFileId = (media: ReadonlyArray<Media>): MediaByFile =>
  new Map(media.map((item) => [item.fileId, item]));

export const useDirectoryMedia = (projectId: string, directory: EntryRef | null, enabled = true) => {
  const { queries } = useStarlight();
  const { data, isError } = useQuery({
    ...queries.media(projectId, directory),
    select: byFileId,
    enabled,
  });
  return data ?? (isError ? NO_MEDIA : undefined);
};

export const useEntryMedia = (projectId: string, directory: EntryRef, { fileId }: Entry) => {
  const { queries } = useStarlight();
  return useQuery({
    ...queries.media(projectId, directory),
    select: (media) => media.find((item) => item.fileId === fileId),
  }).data;
};
