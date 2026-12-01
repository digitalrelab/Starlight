import type { Chat } from "@starlight/client";
import { pullRequestsOf, withoutReady } from "#renderer/features/pull-requests/chat-pull-requests.ts";
import { usePullRequests } from "#renderer/features/pull-requests/use-pull-requests.ts";
import { useIsCommitted } from "#renderer/features/repositories/use-repository.ts";
import { useChatHead } from "./use-chat-head.ts";
import { useIsMidReply } from "./use-is-mid-reply.ts";

export const useChatPullRequests = ({ id, projectId, workingProjectId }: Chat) => {
  const found = pullRequestsOf({ id, head: useChatHead(id) }, usePullRequests(projectId));
  const ready = [found.current, ...found.others].find((each) => each?.notice === "ready");
  const committed = useIsCommitted(workingProjectId ?? projectId, ready?.folder ?? null);
  const midReply = useIsMidReply(id);
  return committed && !midReply ? found : withoutReady(found);
};
