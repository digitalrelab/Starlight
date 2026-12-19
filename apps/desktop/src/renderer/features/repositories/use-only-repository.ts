import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const useOnlyRepository = (projectId: string | null) => {
  const { queries } = useStarlight();
  return useQuery({
    ...queries.repositories(projectId),
    select: (repositories) => (repositories.length === 1 ? repositories[0] : null),
  });
};
