import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useEffect } from "react";
import { DeleteChatsProvider } from "#renderer/features/agent/chat-list/delete-chats.tsx";
import { MainSidebar } from "#renderer/features/app/main-sidebar.tsx";
import { useCurrentProject } from "#renderer/features/projects/use-current-project.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/_app")({
  loader: ({ context: { queryClient, queries } }) =>
    Promise.all([
      queryClient.ensureQueryData(queries.projects()),
      queryClient.ensureQueryData(queries.chats()),
    ]),
  component: AppLayout,
});

function AppLayout() {
  const projectId = useCurrentProject()?.id ?? null;
  const { subscriptions } = useStarlight();
  useEffect(
    () => (projectId === null ? undefined : subscriptions.entries(projectId)),
    [subscriptions, projectId],
  );

  return (
    <DeleteChatsProvider>
      <MainSidebar />
      <Outlet />
    </DeleteChatsProvider>
  );
}
