import { Item } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CliRow } from "#renderer/features/settings/cli-row.tsx";
import { RefreshButton } from "#renderer/features/settings/refresh-button.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/cloudflare")({
  loader: ({ context: { queryClient, queries } }) => {
    void queryClient.prefetchQuery(queries.cli("cloudflare"));
  },
  component: Cloudflare,
});

function Cloudflare() {
  const { queries, mutations } = useStarlight();
  const { data, isFetching, refetch } = useQuery({ ...queries.cli("cloudflare"), throwOnError: true });

  return (
    <SettingsPage
      title="Cloudflare"
      titleActions={<RefreshButton refreshing={isFetching} onRefresh={() => void refetch()} />}
    >
      <Item.List>
        <CliRow cli="cloudflare" status={data} signOut={mutations.signOutOfCloudflare()} />
      </Item.List>
    </SettingsPage>
  );
}
