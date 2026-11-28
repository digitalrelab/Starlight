import { createFileRoute } from "@tanstack/react-router";
import { parseNewChatSearch } from "#renderer/features/navigation/chat-links.ts";
import { NewChat } from "#renderer/features/agent/new-chat.tsx";
import { usePrepareAgentProviders } from "#renderer/features/agent/use-prepare-agent-providers.ts";

export const Route = createFileRoute("/_app/agent")({
  validateSearch: parseNewChatSearch,
  loader: ({ context: { queryClient, queries } }) =>
    Promise.all([
      queryClient.ensureQueryData(queries.chats(null)),
      queryClient.ensureQueryData(queries.agentProviders()),
    ]),
  component: Agent,
});

function Agent() {
  const { draft } = Route.useSearch();
  usePrepareAgentProviders();
  return <NewChat key={draft} project={null} draftId={draft} />;
}
