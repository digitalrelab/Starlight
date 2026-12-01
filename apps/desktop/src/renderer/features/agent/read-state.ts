import { createStore, useStore } from "@starlight/store";
import { windowFocus } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

interface ChatUpdate {
  readonly chatId: string;
  readonly updatedAt: number;
}

const keptUnread = createStore<ChatUpdate | null>(null);

export const keepUnread = (update: ChatUpdate) => keptUnread.set(update);

export const useIsKeptUnread = (chatId: string, updatedAt: number | null) =>
  useStore(keptUnread, (kept) => kept?.chatId === chatId && kept.updatedAt === updatedAt);

export const useMarkRead = (chatId: string) => {
  const { queries, mutations } = useStarlight();
  const { mutate: markRead } = useMutation(mutations.markChatsRead());
  const focused = useStore(windowFocus);
  const { data: unreadAt } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) => chats.find(({ id, unread }) => id === chatId && unread)?.updatedAt ?? null,
  });
  const isKeptUnread = useIsKeptUnread(chatId, unreadAt);

  useEffect(() => {
    if (focused && unreadAt !== null && !isKeptUnread) markRead([chatId]);
  }, [focused, unreadAt, isKeptUnread, markRead, chatId]);

  useEffect(
    () => () => {
      if (keptUnread.get()?.chatId === chatId) keptUnread.set(null);
    },
    [chatId],
  );
};
