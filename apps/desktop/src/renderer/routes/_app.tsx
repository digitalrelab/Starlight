import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AgentSidebar } from "#renderer/features/agent/agent-sidebar.tsx";
import { DeleteChatsProvider } from "#renderer/features/agent/chat-list/delete-chats.tsx";
import { MainSidebar } from "#renderer/features/app/main-sidebar.tsx";
import { useScope } from "#renderer/features/navigation/use-scope.ts";

export const Route = createFileRoute("/_app")({
  loader: ({ context: { queryClient, queries } }) => queryClient.ensureQueryData(queries.projects()),
  component: AppLayout,
});

function AppLayout() {
  const { agent, projectId } = useScope();

  return (
    <>
      <DeleteChatsProvider>
        {agent ? <AgentSidebar /> : <MainSidebar activeProjectId={projectId} />}
      </DeleteChatsProvider>
      <Outlet />
    </>
  );
}
