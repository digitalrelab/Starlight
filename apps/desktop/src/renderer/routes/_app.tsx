import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Suspense } from "react";
import { DeleteChatsProvider } from "#renderer/features/agent/delete-chats.tsx";
import { MainSidebar } from "#renderer/features/app/main-sidebar.tsx";
import { useCurrentProject } from "#renderer/features/projects/use-current-project.ts";
import { useProjectEntries } from "#renderer/features/projects/use-project-entries.ts";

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
  useProjectEntries(projectId);

  return (
    <DeleteChatsProvider>
      <MainSidebar />
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
    </DeleteChatsProvider>
  );
}
