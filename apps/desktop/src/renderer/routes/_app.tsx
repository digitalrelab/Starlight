import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AgentSidebar } from "#renderer/features/agent/agent-sidebar.tsx";
import { MainSidebar } from "#renderer/features/shell/main-sidebar.tsx";
import { useScope } from "#renderer/features/shell/use-scope.ts";

export const Route = createFileRoute("/_app")({
  loader: ({ context: { queryClient, queries } }) => queryClient.ensureQueryData(queries.projects()),
  component: AppLayout,
});

function AppLayout() {
  const { agent, projectId } = useScope();

  return (
    <>
      {agent ? <AgentSidebar /> : <MainSidebar activeProjectId={projectId} />}
      <Outlet />
    </>
  );
}
