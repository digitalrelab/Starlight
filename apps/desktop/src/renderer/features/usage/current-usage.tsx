import { Item } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { MINUTE_MS } from "#renderer/lib/format.ts";
import { useNow } from "#renderer/lib/use-now.ts";
import { UsageMessage } from "./provider-section.tsx";
import { ProviderUsage } from "./provider-usage.tsx";

export const CurrentUsage = () => {
  const { queries } = useStarlight();
  const { data: providers = [], isLoadingError } = useQuery(queries.agentProviders());
  const { data: usage, isError } = useQuery(queries.agentUsage());
  const now = useNow(MINUTE_MS);

  if (isLoadingError) {
    return (
      <Item.List>
        <UsageMessage>Couldn't load providers.</UsageMessage>
      </Item.List>
    );
  }
  return providers.map((provider) => (
    <ProviderUsage
      key={provider.id}
      provider={provider}
      usage={usage?.find((entry) => entry.provider === provider.id)?.usage}
      failed={isError}
      now={now}
    />
  ));
};
