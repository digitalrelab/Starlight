import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useEffect } from "react";
import { DeleteChatsProvider } from "#renderer/features/agent/chat-list/delete-chats.tsx";
import { MainSidebar } from "#renderer/features/app/main-sidebar.tsx";
import { useScope } from "#renderer/features/projects/use-scope.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/_app")({
  loader: ({ context: { queryClient, queries } }) =>
    Promise.all([
      queryClient.ensureQueryData(queries.projects()),
      queryClient.ensureQueryData(queries.chats()),
    ]),
  component: AppLayout,
});

const useProjectEntries = (projectId: string | null) => {
  const { subscriptions } = useStarlight();
  useEffect(
    () => (projectId === null ? undefined : subscriptions.entries(projectId)),
    [subscriptions, projectId],
  );
};

function AppLayout() {
  const { projectId, chatProjectId = null } = useScope();
  useProjectEntries(projectId);
  useProjectEntries(chatProjectId === projectId ? null : chatProjectId);

  return (
    <DeleteChatsProvider>
      <MainSidebar activeProjectId={projectId} />
      <Outlet />
    </DeleteChatsProvider>
  );
}
