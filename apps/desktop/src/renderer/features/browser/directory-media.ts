import { type EntryRef, entryKey, type Media } from "@starlight/client";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export type MediaByKey = ReadonlyMap<string, Media>;

const byKey = (media: ReadonlyArray<Media>): MediaByKey =>
  new Map(media.map((item) => [entryKey(item.ref), item]));

export const useDirectoryMedia = (projectId: string, directory: EntryRef | null, enabled = true) => {
  const { queries } = useStarlight();
  return useQuery({ ...queries.media(projectId, directory), select: byKey, enabled }).data;
};

export const useSuspenseDirectoryMedia = (projectId: string, directory: EntryRef | null) => {
  const { queries } = useStarlight();
  return useSuspenseQuery({ ...queries.media(projectId, directory), select: byKey }).data;
};
