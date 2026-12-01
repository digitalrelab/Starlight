import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { MINUTE_MS } from "#renderer/lib/format.ts";
import { useNow } from "#renderer/lib/use-now.ts";
import { ProviderHistory } from "./provider-history.tsx";

export const HistoricalUsage = () => {
  const { queries } = useStarlight();
  const { data: providers } = useSuspenseQuery(queries.agentProviders());
  const { data: history, isError } = useQuery(queries.usageHistory());
  const now = useNow(MINUTE_MS);

  return providers.map((provider) => (
    <ProviderHistory key={provider.id} provider={provider} history={history} failed={isError} now={now} />
  ));
};
