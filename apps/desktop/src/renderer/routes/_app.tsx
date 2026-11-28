import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useEffect } from "react";
import { AgentSidebar } from "#renderer/features/agent/agent-sidebar.tsx";
import { MainSidebar } from "#renderer/features/app/main-sidebar.tsx";
import { useScope } from "#renderer/features/navigation/use-scope.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/_app")({
  loader: ({ context: { queryClient, queries } }) => queryClient.ensureQueryData(queries.projects()),
  component: AppLayout,
});

function AppLayout() {
  const { agent, projectId } = useScope();
  const { subscriptions } = useStarlight();
  useEffect(
    () => (projectId === null ? undefined : subscriptions.entries(projectId)),
    [subscriptions, projectId],
  );

  return (
    <>
      {agent ? <AgentSidebar /> : <MainSidebar activeProjectId={projectId} />}
      <Outlet />
    </>
  );
}
