import type { ChatStatus, ChatSummary } from "@starlight/client";
import { useStore } from "@starlight/store";
import { windowFocus } from "@starlight/ui";
import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export type ActiveStatus = Exclude<ChatStatus, "idle">;

export type AttentionStatus = Exclude<ActiveStatus, "replying">;

const MOST_URGENT_FIRST: ReadonlyArray<ActiveStatus> = [
  "waiting",
  "failed",
  "interrupted",
  "unread",
  "replying",
];

const URGENCY: ReadonlyArray<ChatStatus> = [...MOST_URGENT_FIRST, "idle"];

export const compareUrgency = (a: ChatStatus, b: ChatStatus) => URGENCY.indexOf(a) - URGENCY.indexOf(b);

export const needsAttention = (status: ChatStatus): status is AttentionStatus =>
  status !== "idle" && status !== "replying";

export const mostUrgent = (statuses: ReadonlyArray<ChatStatus | undefined>) =>
  MOST_URGENT_FIRST.find((status) => statuses.includes(status));

export const isUnseen = (status: ChatStatus | undefined) =>
  status === "unread" || status === "interrupted" || status === "failed";

export const shownStatus = ({ status }: ChatSummary, viewed: boolean): ChatStatus =>
  viewed && isUnseen(status) ? "idle" : status;

export type ProjectStatuses = Readonly<Record<string, ActiveStatus>>;

const NO_STATUSES: ProjectStatuses = {};

export const useOtherProjectStatuses = (currentProjectId: string | undefined): ProjectStatuses => {
  const { queries } = useStarlight();
  const { data: statuses = NO_STATUSES } = useQuery({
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
