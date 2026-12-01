import { type Chat, type ChatPullRequest, isOpenPullRequest, NOTICES_BY_URGENCY } from "@starlight/client";
import { usePullRequests } from "#renderer/features/pull-requests/use-pull-requests.ts";
import { useIsCommitted } from "#renderer/features/repositories/use-repository.ts";
import { useChatHead } from "./use-chat-head.ts";
import { useIsMidReply } from "./use-is-mid-reply.ts";

const withoutReady = (pullRequest: ChatPullRequest): ChatPullRequest =>
  pullRequest.notice === "ready" ? { ...pullRequest, notice: null, merge: null } : pullRequest;

export const useChatPullRequests = ({ id, projectId, workingProjectId }: Chat) => {
  const head = useChatHead(id);
  const midReply = useIsMidReply(id);
  const found = usePullRequests(projectId).filter(({ chatId }) => chatId === id);
  const ready = found.find(({ notice }) => notice === "ready");
  const committed = useIsCommitted(workingProjectId ?? projectId, ready?.folder ?? null);
  const own = committed && !midReply ? found : found.map(withoutReady);
  const current = head?._tag === "Branch" ? own.find(({ branch }) => branch === head.name) : undefined;
  return { current, others: own.filter((each) => each !== current && isOpenPullRequest(each)) };
};

export const useMostUrgentPullRequest = (chat: Chat) => {
  const { current, others } = useChatPullRequests(chat);
  const shown = current ? [current, ...others] : others;
  const mostUrgent = NOTICES_BY_URGENCY.find((each) => shown.some(({ notice }) => notice === each)) ?? null;
  return shown.find(({ notice }) => notice === mostUrgent);
};
