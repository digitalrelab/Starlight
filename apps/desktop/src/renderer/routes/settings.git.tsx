import { Item } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { GitRow } from "#renderer/features/git/git-row.tsx";
import { GitHubRow } from "#renderer/features/git/github-row.tsx";
import { RefreshButton } from "#renderer/features/settings/refresh-button.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/git")({
  loader: ({ context: { queryClient, queries } }) =>
    Promise.all([queryClient.ensureQueryData(queries.git()), queryClient.ensureQueryData(queries.gitHub())]),
  component: Git,
});

function Git() {
  const { queries } = useStarlight();
  const git = useSuspenseQuery(queries.git());
  const gitHub = useSuspenseQuery(queries.gitHub());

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
        <GitHubRow status={gitHub.data} />
      </Item.List>
    </SettingsPage>
  );
}
