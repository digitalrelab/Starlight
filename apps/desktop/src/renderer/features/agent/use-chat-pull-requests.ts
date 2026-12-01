import { type Chat, isOpenPullRequest } from "@starlight/client";
import {
  SHOWN_NOTICES_BY_URGENCY,
  type ShownPullRequest,
} from "#renderer/features/pull-requests/shown-pull-request.ts";
import {
  useMergingPullRequestNumbers,
  usePullRequests,
} from "#renderer/features/pull-requests/use-pull-requests.ts";
import { useIsCommitted } from "#renderer/features/repositories/use-is-committed.ts";
import { useChatHead } from "./use-chat-head.ts";
import { useIsMidReply } from "./use-is-mid-reply.ts";

export const useChatPullRequests = ({ id, projectId, workingProjectId }: Chat) => {
  const head = useChatHead(id);
  const midReply = useIsMidReply(id);
  const found = usePullRequests(projectId, id);
  const ready = found.find(({ notice }) => notice === "ready");
  const committed = useIsCommitted(workingProjectId ?? projectId, ready?.folder ?? null);
  const mergingNumbers = useMergingPullRequestNumbers(projectId, id);
  const uncommitted = committed === false ? "uncommitted" : null;
  const hold = midReply ? "replying" : uncommitted;
  const canMerge = committed === true && !midReply;
  const own = found.map((each): ShownPullRequest => {
    if (isOpenPullRequest(each) && mergingNumbers.includes(each.number))
      return { ...each, notice: "merging", hold: null };
    return each.notice === "ready" && !canMerge
      ? { ...each, notice: null, merge: null, hold }
      : { ...each, hold: null };
  });
  const current = head?._tag === "Branch" ? own.find(({ branch }) => branch === head.name) : undefined;
  return { current, others: own.filter((each) => each !== current && isOpenPullRequest(each)) };
};

export const useMostUrgentPullRequest = (chat: Chat) => {
  const { current, others } = useChatPullRequests(chat);
  const shown = current ? [current, ...others] : others;
  const mostUrgent =
    SHOWN_NOTICES_BY_URGENCY.find((each) => shown.some(({ notice }) => notice === each)) ?? null;
  return shown.find(({ notice }) => notice === mostUrgent);
};
