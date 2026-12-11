import { MCP_SERVERS } from "@starlight/client";
import { Item } from "@starlight/ui";
import { useQueries } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { McpServerRow } from "#renderer/features/settings/mcp-server-row.tsx";
import { RefreshButton } from "#renderer/features/settings/refresh-button.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/mcp-servers")({
  loader: ({ context: { queryClient, queries } }) => {
    for (const server of MCP_SERVERS) void queryClient.prefetchQuery(queries.mcpServer(server));
  },
  component: McpServers,
});

function McpServers() {
  const { queries } = useStarlight();
  const statuses = useQueries({
    queries: MCP_SERVERS.map((server) => ({ ...queries.mcpServer(server), throwOnError: true })),
  });

  return (
    <SettingsPage
      title="MCP servers"
      titleActions={
        <RefreshButton
          refreshing={statuses.some(({ isFetching }) => isFetching)}
          onRefresh={() => statuses.forEach(({ refetch }) => void refetch())}
        />
      }
    >
      <Item.List>
        {MCP_SERVERS.map((server, index) => (
          <McpServerRow key={server} server={server} status={statuses[index]?.data} />
        ))}
      </Item.List>
    </SettingsPage>
  );
}
