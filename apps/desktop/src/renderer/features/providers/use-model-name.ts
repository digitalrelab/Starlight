import type { AgentProvider, Chat } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

const useProvider = <Selected>(id: string, select: (provider: AgentProvider | undefined) => Selected) => {
  const { queries } = useStarlight();
  return useQuery({
    ...queries.agentProviders(),
    select: (providers) => select(providers.find((provider) => provider.id === id)),
  }).data;
};

const modelIn = (provider: AgentProvider | undefined, id: string | null) =>
  provider?.models.find((model) => model.id === id);

export const useModelName = ({ provider, model }: Pick<Chat, "provider" | "model">) =>
  useProvider(provider, (found) => modelIn(found, model)?.name ?? found?.name);

export const useEffortName = ({ provider, model, effort }: Pick<Chat, "provider" | "model" | "effort">) =>
  useProvider(provider, (found) => modelIn(found, model)?.efforts.find(({ id }) => id === effort)?.label);
