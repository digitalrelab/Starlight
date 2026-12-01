import type { ChatStatus, ChatSummary } from "@starlight/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export type ActiveStatus = Exclude<ChatStatus, "idle"> | "unread";

export type AttentionStatus = Exclude<ActiveStatus, "replying">;

type ChatState = Pick<ChatSummary, "status" | "unread">;

export const NEEDS_YOU = "Needs You";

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

interface ActiveChat {
  readonly chat: ChatSummary;
  readonly status: ActiveStatus;
}

export const otherProjectChats = (
  chats: ReadonlyArray<ChatSummary>,
  currentProjectId: string | undefined,
) => {
  const byProject: Record<string, ActiveChat> = {};
  for (const chat of chats) {
    const { projectId } = chat;
    const status = activeStatus(chat);
    if (projectId === currentProjectId || !status) continue;
    if (status !== "replying" && !needsAttention(chat)) continue;
    const found = byProject[projectId];
    const order = found ? compareUrgency(status, found.status) || found.chat.updatedAt - chat.updatedAt : -1;
    if (order < 0) byProject[projectId] = { chat, status };
  }
  return byProject;
};

export const useOtherProjectStatuses = (currentProjectId: string) => {
  const { queries } = useStarlight();
  const { data: statuses } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) => Object.values(otherProjectChats(chats, currentProjectId)).map(({ status }) => status),
  });
  return statuses;
};
