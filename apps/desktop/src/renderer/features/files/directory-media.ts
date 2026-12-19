import type { Entry, EntryRef, Media } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export type MediaByFile = ReadonlyMap<Entry["fileId"], Media>;

const NO_MEDIA: MediaByFile = new Map();

const indexes = new WeakMap<ReadonlyArray<Media>, MediaByFile>();

export const byFileId = (media: ReadonlyArray<Media>): MediaByFile => {
  if (media.length === 0) return NO_MEDIA;
  const known = indexes.get(media);
  if (known) return known;
  const index = new Map<Entry["fileId"], Media>();
  for (const item of media) index.set(item.fileId, item);
  indexes.set(media, index);
  return index;
};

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
    select: (media) => byFileId(media).get(fileId),
  }).data;
};
