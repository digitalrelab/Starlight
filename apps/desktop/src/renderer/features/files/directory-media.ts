import type { Entry, EntryRef, Media } from "@starlight/client";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

const byFileId = (media: ReadonlyArray<Media>): ReadonlyMap<Entry["fileId"], Media> =>
  new Map(media.map((item) => [item.fileId, item]));

export const useDirectoryMedia = (projectId: string, directory: EntryRef | null, enabled = true) => {
  const { queries } = useStarlight();
  return useQuery({ ...queries.media(projectId, directory), select: byFileId, enabled }).data;
};

export const useEntryMedia = (projectId: string, directory: EntryRef, { fileId }: Entry) => {
  const { queries } = useStarlight();
  return useQuery({
    ...queries.media(projectId, directory),
    select: (media) => media.find((item) => item.fileId === fileId),
  }).data;
};

export const useSuspenseDirectoryMedia = (projectId: string, directory: EntryRef | null) => {
  const { queries } = useStarlight();
  return useSuspenseQuery({ ...queries.media(projectId, directory), select: byFileId }).data;
};
