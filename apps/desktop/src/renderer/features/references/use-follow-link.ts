import { type EntryRef, referenceOf } from "@starlight/client";
import { relativePathOf, safeUrl } from "@starlight/markdown";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { chatLink } from "#renderer/features/agent/chat-links.ts";
import { entryLink } from "#renderer/features/files/entry-link.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const useFollowLink = (from?: EntryRef) => {
  const { queries, queryClient } = useStarlight();
  const navigate = useNavigate();

  const openEntry = async (ref: EntryRef) => {
    const link = entryLink(ref, await queryClient.fetchQuery(queries.entryLocation(ref)));
    if (link) await navigate(link);
  };

  const { mutate } = useMutation({
    mutationFn: async (url: string) => {
      if (safeUrl(url)) return void window.open(url);
      const reference = referenceOf(url);
      if (reference)
        return reference._tag === "Chat" ? navigate(chatLink(reference)) : openEntry(reference.ref);
      const path = from && relativePathOf(url);
      if (from && path) return openEntry(await queryClient.fetchQuery(queries.resolvedEntry(from, path)));
    },
  });
  return mutate;
};
