import { Item } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CloudflareRow } from "#renderer/features/cloudflare/cloudflare-row.tsx";
import { GitRow } from "#renderer/features/git/git-row.tsx";
import { GitHubRow } from "#renderer/features/git/github-row.tsx";
import { RefreshButton } from "#renderer/features/settings/refresh-button.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/connections")({
  loader: ({ context: { queryClient, queries } }) => {
    void queryClient.prefetchQuery(queries.git());
    void queryClient.prefetchQuery(queries.gitHub());
    void queryClient.prefetchQuery(queries.cloudflare());
  },
  component: Connections,
});

function Connections() {
  const { queries } = useStarlight();
  const git = useQuery({ ...queries.git(), throwOnError: true });
  const gitHub = useQuery({ ...queries.gitHub(), throwOnError: true });
  const cloudflare = useQuery({ ...queries.cloudflare(), throwOnError: true });

  return (
    <SettingsPage
      title="Connections"
      titleActions={
        <RefreshButton
          refreshing={git.isFetching || gitHub.isFetching || cloudflare.isFetching}
          onRefresh={() => {
            void git.refetch();
            void gitHub.refetch();
            void cloudflare.refetch();
          }}
        />
      }
    >
      <Item.List>
        <GitRow status={git.data} />
        <GitHubRow status={gitHub.data} />
        <CloudflareRow status={cloudflare.data} />
      </Item.List>
    </SettingsPage>
  );
}
