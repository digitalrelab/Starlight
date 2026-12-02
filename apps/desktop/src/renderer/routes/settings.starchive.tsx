import { Item } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { RefreshButton } from "#renderer/features/settings/refresh-button.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { StarchiveAccountCard, StarchiveRow } from "#renderer/features/settings/starchive-row.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/starchive")({
  loader: ({ context: { queryClient, queries } }) => {
    void queryClient.prefetchQuery(queries.starchive());
  },
  component: Starchive,
});

function Starchive() {
  const { queries } = useStarlight();
  const { data, isFetching, refetch } = useQuery({ ...queries.starchive(), throwOnError: true });

  return (
    <SettingsPage
      title="Starchive"
      titleActions={<RefreshButton refreshing={isFetching} onRefresh={() => void refetch()} />}
    >
      <Item.List>
        <StarchiveRow status={data} />
      </Item.List>
      {data?._tag === "Ready" ? <StarchiveAccountCard account={data.account} /> : null}
    </SettingsPage>
  );
}
