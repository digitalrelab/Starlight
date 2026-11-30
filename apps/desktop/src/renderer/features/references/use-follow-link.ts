import type { EntryRef, LinkBase } from "@starlight/client";
import { safeUrl } from "@starlight/markdown";
import { closePopups, toastFailure } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { use } from "react";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { EntryLinkContext } from "./entry-link-context.ts";
import { referenceTargetOf } from "./reference-target.ts";

const onError = (error: Error) => toastFailure("Couldn’t open the link", error.message);

export const useOpenEntry = () => {
  const linkOf = use(EntryLinkContext);
  const { queries, queryClient } = useStarlight();
  const navigate = useNavigate();
  return (ref: EntryRef) =>
    queryClient
      .fetchQuery({ ...queries.locatedEntry(ref), staleTime: 0 })
      .then((located) => {
        const link = linkOf(located);
        if (!link) throw new Error("It isn’t in a project you can open from here.");
        return navigate(link);
      })
      .catch(onError);
};

export const useFollowLink = (base: LinkBase | null = null) => {
  const { queries, queryClient } = useStarlight();
  const navigate = useNavigate();
  const openEntry = useOpenEntry();

  const { mutate } = useMutation({
    onError,
    mutationFn: async (url: string) => {
      closePopups();
      if (safeUrl(url)) return void window.open(url);
      const target = referenceTargetOf(url, base);
      switch (target?._tag) {
        case "Chat": {
          const { chat } = await queryClient.fetchQuery(queries.chat(target.id));
          return navigate(chatLink(chat));
        }
        case "Entry":
          return openEntry(target.ref);
        case "Path":
          return openEntry(
            await queryClient.fetchQuery({
              ...queries.resolvedEntry(target.base, target.path),
              staleTime: 0,
            }),
          );
      }
    },
  });
  return mutate;
};
