import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const useCheckProviders = () => {
  const { queries } = useStarlight();
  const queryClient = useQueryClient();
  const { queryKey } = queries.agentProviders();
  return {
    checking: useIsFetching({ queryKey }) > 0,
    check: () => void queryClient.refetchQueries({ queryKey }),
  };
};
