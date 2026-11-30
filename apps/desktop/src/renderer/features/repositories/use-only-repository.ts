import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const useOnlyRepository = (projectId: string) => {
  const { queries } = useStarlight();
  return useQuery({
    ...queries.repositories(projectId),
    select: ([only, ...others]) => (only && others.length === 0 ? only : null),
  });
};
