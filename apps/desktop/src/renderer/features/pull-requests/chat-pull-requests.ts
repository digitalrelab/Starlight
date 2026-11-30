import {
  type ChatPullRequest,
  type ChatSummary,
  isOpenPullRequest,
  NOTICES_BY_URGENCY,
} from "@starlight/client";

export interface ChatPullRequests {
  readonly current: ChatPullRequest | undefined;
  readonly others: ReadonlyArray<ChatPullRequest>;
}

export const pullRequestsOf = (
  { id, head }: Pick<ChatSummary, "id" | "head">,
  pullRequests: ReadonlyArray<ChatPullRequest>,
): ChatPullRequests => {
  const own = pullRequests.filter(({ chatId }) => chatId === id);
  const current = head?._tag === "Branch" ? own.find(({ branch }) => branch === head.name) : undefined;
  return { current, others: own.filter((each) => each !== current && isOpenPullRequest(each)) };
};

export const mostUrgentOf = ({ current, others }: ChatPullRequests) => {
  const shown = current ? [current, ...others] : others;
  const urgent = NOTICES_BY_URGENCY.find((each) => shown.some(({ notice }) => notice === each));
  return urgent ? shown.find(({ notice }) => notice === urgent) : shown[0];
};
