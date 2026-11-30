import type { Chat } from "@starlight/client";
import { pullRequestsOf } from "#renderer/features/pull-requests/chat-pull-requests.ts";
import { usePullRequests } from "#renderer/features/pull-requests/use-pull-requests.ts";
import { useChatHead } from "./use-chat-head.ts";

export const useChatPullRequests = ({ id, projectId }: Chat) =>
  pullRequestsOf({ id, head: useChatHead(id) }, usePullRequests(projectId, { refreshes: false }));
