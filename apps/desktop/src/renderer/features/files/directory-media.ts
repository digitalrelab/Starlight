import { type EntryRef, entryKey, type Media } from "@starlight/client";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

const byKey = (media: ReadonlyArray<Media>): ReadonlyMap<string, Media> =>
  new Map(media.map((item) => [entryKey(item.ref), item]));

export const useDirectoryMedia = (projectId: string, directory: EntryRef | null, enabled = true) => {
  const { queries } = useStarlight();
  return useQuery({ ...queries.media(projectId, directory), select: byKey, enabled }).data;
};

export const useEntryMedia = (projectId: string, directory: EntryRef, ref: EntryRef) => {
  const { queries } = useStarlight();
  const key = entryKey(ref);
  return useQuery({
    ...queries.media(projectId, directory),
    select: (media) => media.find((item) => entryKey(item.ref) === key),
  }).data;
};

export const useSuspenseDirectoryMedia = (projectId: string, directory: EntryRef | null) => {
  const { queries } = useStarlight();
  return useSuspenseQuery({ ...queries.media(projectId, directory), select: byKey }).data;
};
