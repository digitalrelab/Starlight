import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AgentShell } from "#renderer/features/agent/agent-shell.tsx";
import { MainShell } from "#renderer/features/shell/main-shell.tsx";
import { useScope } from "#renderer/features/shell/use-scope.ts";

export const Route = createFileRoute("/_app")({
  loader: ({ context: { queryClient, queries } }) => queryClient.ensureQueryData(queries.projects()),
  component: AppLayout,
});

function AppLayout() {
  const { agent, projectId } = useScope();

  return agent ? (
    <AgentShell>
      <Outlet />
    </AgentShell>
  ) : (
    <MainShell activeProjectId={projectId}>
      <Outlet />
    </MainShell>
  );
}
