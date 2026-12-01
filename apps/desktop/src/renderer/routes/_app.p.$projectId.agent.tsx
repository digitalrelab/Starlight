import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { AgentPage } from "#renderer/features/agent/agent-page.tsx";
import { isDraftElsewhere } from "#renderer/features/agent/chat-drafts.ts";
import { usePrepareAgentProviders } from "#renderer/features/agent/use-prepare-agent-providers.ts";
import { newChatLink, parseNewChatSearch } from "#renderer/features/navigation/chat-links.ts";
import { FileViewer } from "#renderer/features/viewer/file-viewer.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/_app/p/$projectId/agent")({
  validateSearch: parseNewChatSearch,
  beforeLoad: ({ params: { projectId }, search: { draft } }) => {
    if (draft !== undefined && isDraftElsewhere(draft, projectId)) {
      throw redirect({ ...newChatLink(projectId), replace: true });
    }
  },
  loader: ({ context: { queryClient, queries }, params: { projectId } }) => {
    void queryClient.prefetchQuery(queries.worktreeOptions(projectId));
    return Promise.all([
      queryClient.ensureQueryData(queries.project(projectId)),
      queryClient.ensureQueryData(queries.agentProviders()),
    ]);
  },
  component: Agent,
});

function Agent() {
  const { projectId } = Route.useParams();
  const { draft } = Route.useSearch();
  const { queries } = useStarlight();
  const { data: project } = useSuspenseQuery(queries.project(projectId));
  usePrepareAgentProviders();
  return (
    <>
      <AgentPage key={projectId} project={project} draftId={draft} />
      <FileViewer backTo="Agent" />
    </>
  );
}
