import { type EntryRef, type LinkBase, referenceOf, relativePathOf } from "@starlight/client";
import { safeUrl } from "@starlight/markdown";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { chatLink } from "#renderer/features/agent/chat-links.ts";
import { entryLink } from "#renderer/features/files/entry-link.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const useFollowLink = (base: LinkBase | null = null) => {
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
      const path = relativePathOf(url);
      if (base && path)
        return openEntry(
          await queryClient.fetchQuery(
            base._tag === "File"
              ? queries.resolvedEntry(base.ref, path)
              : queries.projectEntry(base.id, path),
          ),
        );
    },
  });
  return mutate;
};
