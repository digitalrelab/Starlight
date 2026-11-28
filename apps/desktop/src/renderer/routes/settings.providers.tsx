import { Item } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CheckProvidersButton } from "#renderer/features/providers/check-providers-button.tsx";
import { ProviderRow } from "#renderer/features/providers/provider-row.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/providers")({
  loader: ({ context: { queryClient, queries } }) => queryClient.ensureQueryData(queries.agentProviders()),
  component: Providers,
});

function Providers() {
  const { queries } = useStarlight();
  const { data: providers } = useSuspenseQuery(queries.agentProviders());

  return (
    <SettingsPage title="Providers" titleActions={<CheckProvidersButton />}>
      <Item.List>
        {providers.map((provider) => (
          <ProviderRow key={provider.id} provider={provider} />
        ))}
      </Item.List>
    </SettingsPage>
  );
}
