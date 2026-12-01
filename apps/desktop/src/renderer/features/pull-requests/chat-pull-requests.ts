import {
  type ChatPullRequest,
  type ChatSummary,
  isOpenPullRequest,
  NOTICES_BY_URGENCY,
} from "@starlight/client";

export const pullRequestsOf = (
  { id, head }: Pick<ChatSummary, "id" | "head">,
  pullRequests: ReadonlyArray<ChatPullRequest>,
) => {
  const own = pullRequests.filter(({ chatId }) => chatId === id);
  const current = head?._tag === "Branch" ? own.find(({ branch }) => branch === head.name) : undefined;
  return { current, others: own.filter((each) => each !== current && isOpenPullRequest(each)) };
};

export const withoutReady = ({
  current,
  others,
}: ReturnType<typeof pullRequestsOf>): ReturnType<typeof pullRequestsOf> => {
  const hideReady = (each: ChatPullRequest): ChatPullRequest =>
    each.notice === "ready" ? { ...each, notice: null, merge: null } : each;
  return { current: current && hideReady(current), others: others.map(hideReady) };
};

export const mostUrgentOf = ({ current, others }: ReturnType<typeof pullRequestsOf>) => {
  const shown = current ? [current, ...others] : others;
  const mostUrgent = NOTICES_BY_URGENCY.find((each) => shown.some(({ notice }) => notice === each)) ?? null;
  return shown.find(({ notice }) => notice === mostUrgent);
};
