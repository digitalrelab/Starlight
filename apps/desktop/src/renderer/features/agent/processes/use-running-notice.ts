import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const useRunningNotice = (chatIds: ReadonlyArray<string>) => {
  const { queries } = useStarlight();
  const { data: running } = useQuery({
    ...queries.hasRunningProcesses(chatIds),
    enabled: chatIds.length > 0,
  });
  return running ? " Anything running will stop." : "";
};
