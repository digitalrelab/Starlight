import { useStore } from "@starlight/store";
import { windowFocus } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export const useMarkRead = (chatId: string) => {
  const { queries, mutations } = useStarlight();
  const { mutate: markRead } = useMutation(mutations.markChatsRead());
  const focused = useStore(windowFocus);
  const { data: unreadAt } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) => chats.find(({ id, unread }) => id === chatId && unread)?.updatedAt ?? null,
  });

  useEffect(() => {
    if (focused && unreadAt !== null) markRead([chatId]);
  }, [focused, unreadAt, markRead, chatId]);
};
