import { createFileRoute } from "@tanstack/react-router";
import { AgentPage } from "#renderer/features/agent/agent-page.tsx";
import { usePrepareAgentProviders } from "#renderer/features/agent/use-prepare-agent-providers.ts";
import { parseNewChatSearch } from "#renderer/features/navigation/chat-links.ts";

export const Route = createFileRoute("/_app/agent")({
  validateSearch: parseNewChatSearch,
  loader: ({ context: { queryClient, queries } }) => queryClient.ensureQueryData(queries.agentProviders()),
  component: Agent,
});

function Agent() {
  const { draft } = Route.useSearch();
  usePrepareAgentProviders();
  return <AgentPage key={draft} draftId={draft} />;
}
