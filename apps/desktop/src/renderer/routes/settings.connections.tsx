import { Item } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { GitRow } from "#renderer/features/git/git-row.tsx";
import { GitHubRow } from "#renderer/features/git/github-row.tsx";
import { RefreshButton } from "#renderer/features/settings/refresh-button.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/connections")({
  loader: ({ context: { queryClient, queries } }) => {
    void queryClient.prefetchQuery(queries.git());
    void queryClient.prefetchQuery(queries.gitHub());
  },
  component: Connections,
});

function Connections() {
  const { queries } = useStarlight();
  const git = useQuery({ ...queries.git(), throwOnError: true });
  const gitHub = useQuery({ ...queries.gitHub(), throwOnError: true });

  return (
    <SettingsPage
      title="Connections"
      titleActions={
        <RefreshButton
          refreshing={git.isFetching || gitHub.isFetching}
          onRefresh={() => {
            void git.refetch();
            void gitHub.refetch();
          }}
        />
      }
    >
      <Item.List>
        <GitRow status={git.data} />
        <GitHubRow status={gitHub.data} />
      </Item.List>
      <p className="px-4 text-xs text-subtlest">
        <a href="https://git-scm.com/community/logos" target="_blank" rel="noreferrer">
          Git logo
        </a>{" "}
        by Jason Long, recolored, under{" "}
        <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">
          CC BY 3.0
        </a>
      </p>
    </SettingsPage>
  );
}
