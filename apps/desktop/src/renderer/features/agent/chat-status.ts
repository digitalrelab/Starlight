import { type ChatStatus, type ChatSummary, isMidReply } from "@starlight/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export type ActiveStatus = Exclude<ChatStatus, "idle"> | "unread";

export type AttentionStatus = Exclude<ActiveStatus, "replying">;

type ChatState = Pick<ChatSummary, "status" | "unread">;

export const NEEDS_YOU = "Needs You";

export const canMarkUnread = ({ status, unread }: ChatState) => !isMidReply(status) && !unread;

export const waitingFirst = (a: ChatStatus, b: ChatStatus) =>
  Number(b === "waiting") - Number(a === "waiting");

export const activeStatus = ({ status, unread }: ChatState): ActiveStatus | undefined => {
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
