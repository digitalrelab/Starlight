import { Item } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { GitRow } from "#renderer/features/git/git-row.tsx";
import { DefaultStartPlace } from "#renderer/features/git/start-place-settings.tsx";
import { CliRow } from "#renderer/features/settings/cli-row.tsx";
import { RefreshButton } from "#renderer/features/settings/refresh-button.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/git")({
  loader: ({ context: { queryClient, queries } }) => {
    void queryClient.prefetchQuery(queries.git());
    void queryClient.prefetchQuery(queries.cli("gitHub"));
  },
  component: Git,
});

function Git() {
  const { queries } = useStarlight();
  const git = useQuery({ ...queries.git(), throwOnError: true });
  const gitHub = useQuery({ ...queries.cli("gitHub"), throwOnError: true });

  return (
    <SettingsPage
      title="Git"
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
        <CliRow cli="gitHub" status={gitHub.data} />
      </Item.List>
      <DefaultStartPlace />
    </SettingsPage>
  );
}
