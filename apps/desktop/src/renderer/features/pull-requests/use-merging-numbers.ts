import type { MergeChoice } from "@starlight/client";
import { type Mutation, useMutationState } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const useMergingNumbers = (projectId: string, chatId: string) => {
  const { mutations } = useStarlight();
  return useMutationState({
    filters: { mutationKey: mutations.mergePullRequest(projectId, chatId).mutationKey, status: "pending" },
    select: ({ state }: Mutation<void, Error, MergeChoice>) => state.variables?.number,
  });
};
