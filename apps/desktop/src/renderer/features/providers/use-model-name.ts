import type { Chat } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const useModelName = ({ provider, model }: Pick<Chat, "provider" | "model">) => {
  const { queries } = useStarlight();
  const { data } = useQuery({
    ...queries.agentProviders(),
    select: (providers) => {
      const found = providers.find(({ id }) => id === provider);
      return found?.models.find(({ id }) => id === model)?.name ?? found?.name;
    },
  });
  return data;
};
