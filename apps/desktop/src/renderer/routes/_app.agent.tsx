import { createFileRoute, redirect } from "@tanstack/react-router";
import { AgentPage } from "#renderer/features/agent/agent-page.tsx";
import { usePrepareAgentProviders } from "#renderer/features/agent/use-prepare-agent-providers.ts";
import { parseNewChatSearch } from "#renderer/features/navigation/chat-links.ts";

export const Route = createFileRoute("/_app/agent")({
  validateSearch: parseNewChatSearch,
  loader: async ({ context: { queryClient, queries } }) => {
    const projects = await queryClient.ensureQueryData(queries.projects());
    if (projects.length === 0) throw redirect({ to: "/", replace: true });
    await queryClient.ensureQueryData(queries.agentProviders());
  },
  component: Agent,
});

function Agent() {
  const { draft } = Route.useSearch();
  usePrepareAgentProviders();
  return <AgentPage draftId={draft} />;
}
