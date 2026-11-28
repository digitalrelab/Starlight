import { type EntryRef, type LinkBase, linkTargetOf } from "@starlight/client";
import { safeUrl } from "@starlight/markdown";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const useFollowLink = (base: LinkBase | null = null) => {
  const { queries, queryClient } = useStarlight();
  const navigate = useNavigate();

  const openEntry = async (ref: EntryRef) => {
    const link = entryLink(await queryClient.fetchQuery(queries.locatedEntry(ref)));
    if (link) await navigate(link);
  };

  const { mutate } = useMutation({
    mutationFn: async (url: string) => {
      if (safeUrl(url)) return void window.open(url);
      const target = linkTargetOf(url);
      switch (target?._tag) {
        case "Chat":
          return navigate(chatLink(target));
        case "Entry":
          return openEntry(target.ref);
        case "Path":
          if (!base) return;
          return openEntry(
            await queryClient.fetchQuery({ ...queries.resolvedEntry(base, target.path), staleTime: 0 }),
          );
      }
    },
  });
  return mutate;
};
