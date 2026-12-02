import type { AgentProvider, Chat } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

const useProviders = <Selected>(select: (providers: ReadonlyArray<AgentProvider>) => Selected) => {
  const { queries } = useStarlight();
  return useQuery({ ...queries.agentProviders(), select }).data;
};

export const useModelName = ({ provider, model }: Pick<Chat, "provider" | "model">) =>
  useProviders((providers) => {
    const found = providers.find(({ id }) => id === provider);
    return found?.models.find(({ id }) => id === model)?.name ?? found?.name;
  });

export const useEffortName = ({ provider, model, effort }: Pick<Chat, "provider" | "model" | "effort">) =>
  useProviders(
    (providers) =>
      providers
        .find(({ id }) => id === provider)
        ?.models.find(({ id }) => id === model)
        ?.efforts.find(({ id }) => id === effort)?.label,
  );
