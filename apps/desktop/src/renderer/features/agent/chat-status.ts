import type { ChatStatus, ChatSummary } from "@starlight/client";
import { useStore } from "@starlight/store";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { windowFocus } from "#renderer/lib/window-focus.ts";

export const isUnseen = (status: ChatStatus | undefined) => status === "unread" || status === "failed";

export const shownStatus = ({ status }: ChatSummary, viewed: boolean): ChatStatus =>
  viewed && isUnseen(status) ? "idle" : status;

export const isOutside = (ownerId: string | null, projectId: string | null) =>
  ownerId === null || ownerId !== projectId;

const MOST_URGENT_FIRST = ["waiting", "failed", "unread", "replying"] as const;

export const useStatusOutside = (projectId: string | null) => {
  const { queries } = useStarlight();
  const { chatId } = useParams({ strict: false });
  const viewed = useStore(windowFocus, (focused) => (focused ? chatId : undefined));
  const { data: status } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) => {
      const outside = new Set(
        chats
          .filter((chat) => isOutside(chat.projectId, projectId))
          .map((chat) => shownStatus(chat, chat.id === viewed)),
      );
      return MOST_URGENT_FIRST.find((candidate) => outside.has(candidate));
    },
  });
  return status;
};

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
