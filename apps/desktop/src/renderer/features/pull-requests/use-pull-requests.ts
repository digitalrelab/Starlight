import type { ChatPullRequest } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { MINUTE_MS } from "#renderer/lib/format.ts";
import { useNow } from "#renderer/lib/use-now.ts";

const KEPT_AFTER_FAILURE_MS = 15 * MINUTE_MS;

const NONE: ReadonlyArray<ChatPullRequest> = [];

export const useRefreshPullRequests = (projectId: string) => {
  const { queries } = useStarlight();
  useQuery(queries.pullRequests(projectId));
};

export const usePullRequests = (projectId: string) => {
  const { queries } = useStarlight();
  const {
    data = NONE,
    isError,
    dataUpdatedAt,
  } = useQuery({
    ...queries.pullRequests(projectId),
    enabled: false,
  });
  const now = useNow(MINUTE_MS);
  return isError && now - dataUpdatedAt > KEPT_AFTER_FAILURE_MS ? NONE : data;
};
