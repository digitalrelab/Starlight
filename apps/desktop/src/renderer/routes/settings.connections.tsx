import { CliId } from "@starlight/client";
import { Item } from "@starlight/ui";
import { useQueries, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { GitRow } from "#renderer/features/git/git-row.tsx";
import { CliRow } from "#renderer/features/settings/cli-row.tsx";
import { RefreshButton } from "#renderer/features/settings/refresh-button.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/connections")({
  loader: ({ context: { queryClient, queries } }) => {
    void queryClient.prefetchQuery(queries.git());
    for (const cli of CliId.literals) void queryClient.prefetchQuery(queries.cli(cli));
  },
  component: Connections,
});

function Connections() {
  const { queries } = useStarlight();
  const git = useQuery({ ...queries.git(), throwOnError: true });
  const clis = useQueries({
    queries: CliId.literals.map((cli) => ({ ...queries.cli(cli), throwOnError: true })),
  });

  return (
    <SettingsPage
      title="Connections"
      titleActions={
        <RefreshButton
          refreshing={[git, ...clis].some(({ isFetching }) => isFetching)}
          onRefresh={() => {
            for (const { refetch } of [git, ...clis]) void refetch();
          }}
        />
      }
    >
      <Item.List>
        <GitRow status={git.data} />
        {CliId.literals.map((cli, index) => (
          <CliRow key={cli} cli={cli} status={clis[index]?.data} />
        ))}
      </Item.List>
    </SettingsPage>
  );
}
