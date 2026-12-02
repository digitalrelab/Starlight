import type { ChatStatus, ChatSummary } from "@starlight/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export type ActiveStatus = Exclude<ChatStatus, "idle"> | "unread";

export type AttentionStatus = Exclude<ActiveStatus, "replying">;

type ChatState = Pick<ChatSummary, "status" | "unread">;

export const NEEDS_YOU = "Needs You";

const needsAnswer = (status: ChatStatus) => status === "waiting" || status === "asking";

export const waitingFirst = (a: ChatStatus, b: ChatStatus) => Number(needsAnswer(b)) - Number(needsAnswer(a));

export const activeStatus = ({ status, unread }: ChatState): ActiveStatus | undefined => {
  if (status === "idle") return unread ? "unread" : undefined;
  return status;
};

export const needsAttention = ({ status, unread }: ChatState) => needsAnswer(status) || unread;

const MOST_URGENT_FIRST: ReadonlyArray<ActiveStatus> = [
  "waiting",
  "asking",
  "failed",
  "interrupted",
  "unread",
  "replying",
];

export const compareUrgency = (a: ActiveStatus, b: ActiveStatus) =>
  MOST_URGENT_FIRST.indexOf(a) - MOST_URGENT_FIRST.indexOf(b);

export const isAttentionStatus = (status: ActiveStatus | undefined): status is AttentionStatus =>
  status !== undefined && status !== "replying";

interface Activity {
  readonly chat: ChatSummary;
  readonly status: ActiveStatus;
}

const compareActivity = (a: Activity, b: Activity) =>
  compareUrgency(a.status, b.status) || b.chat.updatedAt - a.chat.updatedAt;

export const otherProjectActivity = (
  chats: ReadonlyArray<ChatSummary>,
  currentProjectId: string | undefined,
) => {
  const byProject: Record<string, Activity> = {};
  for (const chat of chats) {
    const { projectId } = chat;
    const status = activeStatus(chat);
    if (projectId === currentProjectId || !status) continue;
    if (status !== "replying" && !needsAttention(chat)) continue;
    const activity = { chat, status };
    const shown = byProject[projectId];
    if (!shown || compareActivity(activity, shown) < 0) byProject[projectId] = activity;
  }
  return byProject;
};

export const useOtherProjectAttention = (currentProjectId: string) => {
  const { queries } = useStarlight();
  const { data: statuses } = useSuspenseQuery({
    ...queries.chats(),
    select: (chats) =>
      Object.values(otherProjectActivity(chats, currentProjectId))
        .map(({ status }) => status)
        .filter(isAttentionStatus)
        .toSorted(compareUrgency),
  });
  return statuses[0];
};
