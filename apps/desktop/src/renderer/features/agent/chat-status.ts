import type { ChatStatus, ChatSummary } from "@starlight/client";
import { useStore } from "@starlight/store";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { windowFocus } from "#renderer/lib/window-focus.ts";

export type ActiveStatus = Exclude<ChatStatus, "idle">;

export type AttentionStatus = Exclude<ActiveStatus, "replying">;

const MOST_URGENT_FIRST: ReadonlyArray<ActiveStatus> = ["waiting", "failed", "unread", "replying"];

export const mostUrgent = (statuses: ReadonlyArray<ChatStatus | undefined>) =>
  MOST_URGENT_FIRST.find((status) => statuses.includes(status));

export const isUnseen = (status: ChatStatus | undefined) => status === "unread" || status === "failed";

export const shownStatus = ({ status }: ChatSummary, viewed: boolean): ChatStatus =>
  viewed && isUnseen(status) ? "idle" : status;

export const useOtherProjectStatuses = (currentProjectId: string) => {
  const { queries } = useStarlight();
  const { data: statuses } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) => {
      const byProject: Record<string, ActiveStatus> = {};
      for (const { projectId, status } of chats) {
        if (projectId === currentProjectId) continue;
        const urgent = mostUrgent([byProject[projectId], status]);
        if (urgent) byProject[projectId] = urgent;
      }
      return byProject;
    },
  });
  return statuses;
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
