import { entryReference, type Reference } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useMatch, useParams } from "@tanstack/react-router";
import { toDirectory, toFile } from "#renderer/features/browser/directory-search.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const useBrowsedReferences = () => {
  const search = useMatch({
    from: "/_app/p/$projectId/",
    shouldThrow: false,
    select: (match) => match.search,
  });
  return search && [toFile(search), toDirectory(search)].filter((ref) => ref !== null).map(entryReference);
};

export const useShownReference = (): Reference | undefined => {
  const { queries } = useStarlight();
  const { chatId } = useParams({ strict: false });
  const { data: chat } = useQuery({
    ...queries.chat(chatId ?? ""),
    enabled: chatId !== undefined,
    select: ({ chat: { id } }): Reference => ({ _tag: "Chat", id }),
  });
  return useBrowsedReferences()?.[0] ?? chat;
};
