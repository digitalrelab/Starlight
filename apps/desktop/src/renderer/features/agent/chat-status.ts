import type { ChatStatus, ChatSummary } from "@starlight/client";
import { useStore } from "@starlight/store";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { windowFocus } from "#renderer/lib/window-focus.ts";

export const isUnseen = (status: ChatStatus | undefined) => status === "unread" || status === "failed";

export const shownStatus = ({ status }: ChatSummary, viewed: boolean): ChatStatus =>
  viewed && isUnseen(status) ? "idle" : status;

export const useMarkRead = (chatId: string) => {
  const { queries, mutations } = useStarlight();
  const { mutate: markRead } = useMutation(mutations.markChatRead());
  const focused = useStore(windowFocus);
  const { data: unseen } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) => isUnseen(chats.find(({ id }) => id === chatId)?.status),
  });

  useEffect(() => {
    if (focused && unseen) markRead(chatId);
  }, [focused, unseen, markRead, chatId]);
};
