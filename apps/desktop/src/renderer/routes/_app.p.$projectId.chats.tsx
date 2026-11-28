import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { parseNewChatSearch } from "#renderer/features/navigation/chat-links.ts";
import { NewChat } from "#renderer/features/agent/new-chat.tsx";
import { usePrepareAgentProviders } from "#renderer/features/agent/use-prepare-agent-providers.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/_app/p/$projectId/chats")({
  validateSearch: parseNewChatSearch,
  loader: ({ context: { queryClient, queries } }) => queryClient.ensureQueryData(queries.agentProviders()),
  component: ProjectNewChat,
});

function ProjectNewChat() {
  const { projectId } = Route.useParams();
  const { draft } = Route.useSearch();
  const { queries } = useStarlight();
  const { data: project } = useSuspenseQuery(queries.project(projectId));
  usePrepareAgentProviders();
  return <NewChat key={draft ?? projectId} project={project} draftId={draft} />;
}
