import type { ChatStatus } from "@starlight/client";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { useWindowFocused } from "#renderer/lib/use-window-focused.ts";

export const isUnseen = (status: ChatStatus | undefined) => status === "unread" || status === "failed";

export const useMarkRead = (chatId: string, projectId: string | null) => {
  const { queries, mutations } = useStarlight();
  const { mutate: markRead } = useMutation(mutations.markChatRead());
  const focused = useWindowFocused();
  const { data: unseen } = useSuspenseQuery({
    ...queries.chats(projectId),
    select: (chats) => isUnseen(chats.find(({ id }) => id === chatId)?.status),
  });

  useEffect(() => {
    if (focused && unseen) markRead(chatId);
  }, [focused, unseen, markRead, chatId]);
};
