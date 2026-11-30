import type { Chat } from "@starlight/client";
import { pullRequestOf } from "#renderer/features/pull-requests/pull-request-of.ts";
import { usePullRequests } from "#renderer/features/pull-requests/use-pull-requests.ts";
import { useChatHead } from "./use-chat-head.ts";

export const useChatPullRequest = ({ id, projectId }: Chat) =>
  pullRequestOf(useChatHead(id), usePullRequests(projectId, { refreshes: false }));
