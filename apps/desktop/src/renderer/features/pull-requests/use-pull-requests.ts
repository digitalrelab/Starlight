import type { ChatPullRequest } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { MINUTE_MS } from "#renderer/lib/format.ts";

const KEPT_AFTER_FAILURE_MS = 15 * MINUTE_MS;

const NONE: ReadonlyArray<ChatPullRequest> = [];

export const useRefreshPullRequests = (projectId: string) => {
  const { queries } = useStarlight();
  useQuery({ ...queries.pullRequests(projectId), notifyOnChangeProps: [] });
};

export const usePullRequests = (projectId: string, chatId: string) => {
  const { queries } = useStarlight();
  const {
    data = NONE,
    isError,
    dataUpdatedAt,
    errorUpdatedAt,
  } = useQuery({
    ...queries.pullRequests(projectId),
    enabled: false,
    select: (pullRequests) => pullRequests.filter((each) => each.chatId === chatId),
    notifyOnChangeProps: ["data", "isError", "errorUpdatedAt"],
  });
  return isError && errorUpdatedAt - dataUpdatedAt > KEPT_AFTER_FAILURE_MS ? NONE : data;
};
