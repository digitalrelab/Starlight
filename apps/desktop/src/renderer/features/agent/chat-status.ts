import type { ChatStatus, ChatSummary } from "@starlight/client";
import { useStore } from "@starlight/store";
import { windowFocus } from "@starlight/ui";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export type ActiveStatus = Exclude<ChatStatus, "idle" | "done"> | "unread";

export type AttentionStatus = Exclude<ActiveStatus, "replying">;

type ChatState = Pick<ChatSummary, "status" | "unread">;

export const YOUR_TURN = "Your Turn";

export const isYourTurn = (status: ChatStatus) => status !== "replying" && status !== "done";

export const canMarkDone = (status: ChatStatus) => isYourTurn(status) && status !== "waiting";

export const waitingFirst = (a: ChatStatus, b: ChatStatus) =>
  Number(b === "waiting") - Number(a === "waiting");

export const activeStatus = ({ status, unread }: ChatState): ActiveStatus | undefined => {
  if (status === "done") return undefined;
  if (status === "idle") return unread ? "unread" : undefined;
  return status;
};

export const needsAttention = ({ status, unread }: ChatState) => status === "waiting" || unread;

const MOST_URGENT_FIRST: ReadonlyArray<ActiveStatus> = [
  "waiting",
  "failed",
  "interrupted",
  "unread",
  "replying",
];

export const compareUrgency = (a: ActiveStatus, b: ActiveStatus) =>
  MOST_URGENT_FIRST.indexOf(a) - MOST_URGENT_FIRST.indexOf(b);

export const isAttentionStatus = (status: ActiveStatus | undefined): status is AttentionStatus =>
  status !== undefined && status !== "replying";

export const mostUrgent = (statuses: ReadonlyArray<ActiveStatus | undefined>) =>
  MOST_URGENT_FIRST.find((status) => statuses.includes(status));

export const otherProjectStatuses = (
  chats: ReadonlyArray<ChatSummary>,
  currentProjectId: string | undefined,
) => {
  const byProject: Record<string, ActiveStatus> = {};
  for (const chat of chats) {
    const { projectId, status } = chat;
    if (projectId === currentProjectId) continue;
    if (status !== "replying" && !needsAttention(chat)) continue;
    const urgent = mostUrgent([byProject[projectId], activeStatus(chat)]);
    if (urgent) byProject[projectId] = urgent;
  }
  return byProject;
};

export const useOtherProjectStatuses = (currentProjectId: string) => {
  const { queries } = useStarlight();
  const { data: statuses } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) => otherProjectStatuses(chats, currentProjectId),
  });
  return statuses;
};

export const useMarkRead = (chatId: string) => {
  const { queries, mutations } = useStarlight();
  const { mutate: markRead } = useMutation(mutations.markChatRead());
  const focused = useStore(windowFocus);
  const { data: unreadAt } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) => chats.find(({ id, unread }) => id === chatId && unread)?.updatedAt ?? null,
  });

  useEffect(() => {
    if (focused && unreadAt !== null) markRead(chatId);
  }, [focused, unreadAt, markRead, chatId]);
};
