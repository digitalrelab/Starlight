import type { ChatSummary } from "@starlight/client";
import { createStore, useStore } from "@starlight/store";
import { windowFocus } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

interface ChatUpdate {
  readonly id: string;
  readonly updatedAt: ChatSummary["updatedAt"] | null;
}

const leftUnread = createStore<ChatUpdate | null>(null);

export const leaveUnread = (update: ChatUpdate) => leftUnread.set(update);

export const useIsLeftUnread = ({ id, updatedAt }: ChatUpdate) =>
  useStore(leftUnread, (left) => left?.id === id && left.updatedAt === updatedAt);

export const useMarkRead = (chatId: string) => {
  const { queries, mutations } = useStarlight();
  const { mutate: markRead } = useMutation(mutations.markChatsRead());
  const focused = useStore(windowFocus);
  const { data: unreadAt } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) => chats.find(({ id, unread }) => id === chatId && unread)?.updatedAt ?? null,
  });
  const isLeftUnread = useIsLeftUnread({ id: chatId, updatedAt: unreadAt });

  useEffect(() => {
    if (focused && unreadAt !== null && !isLeftUnread) markRead([chatId]);
  }, [focused, unreadAt, isLeftUnread, markRead, chatId]);

  useEffect(
    () => () => {
      if (leftUnread.get()?.id === chatId) leftUnread.set(null);
    },
    [chatId],
  );
};
