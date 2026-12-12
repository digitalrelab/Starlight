import type { EntryRef, LinkBase } from "@starlight/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";

export const MISSING = "Can’t be found";

export const useLocatedEntry = (ref: EntryRef) => {
  const { queries } = useStarlight();
  const queryClient = useQueryClient();
  return useQuery({
    ...queries.locatedEntry(ref),
    placeholderData: () => queryClient.getQueryData(queries.openedFile(ref).queryKey),
  });
};

export const useEntryReference = (ref: EntryRef) => {
  const { data: located, isError } = useLocatedEntry(ref);
  return {
    located,
    icon: { kind: located ? itemKindOf(located.entry) : "other", token: located?.token ?? null },
    link: located && !isError ? entryLink(located) : undefined,
    unresolved: isError ? MISSING : located?.location === null ? "Not in a project" : undefined,
  };
};

export const usePathReference = (base: LinkBase, path: string) => {
  const { queries } = useStarlight();
  const { data: entry, isError } = useQuery(queries.resolvedEntry(base, path));
  return { entry, unresolved: isError ? MISSING : undefined };
};

export const useChatReference = (id: string) => {
  const { queries } = useStarlight();
  const { data: chat, isSuccess } = useQuery({
    ...queries.chats(),
    select: (chats) => chats.find((candidate) => candidate.id === id),
  });
  return { chat, link: chat && chatLink(chat), unresolved: isSuccess && !chat ? MISSING : undefined };
};
