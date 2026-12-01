import { createFileRoute, Outlet } from "@tanstack/react-router";
import { DeleteProjectProvider } from "#renderer/features/agent/delete-project.tsx";
import { FileViewer } from "#renderer/features/viewer/file-viewer.tsx";
import { SettingsSidebar } from "#renderer/features/settings/settings-sidebar.tsx";

export const Route = createFileRoute("/settings")({
  loader: ({ context: { queryClient, queries } }) => queryClient.ensureQueryData(queries.projects()),
  component: () => (
    <DeleteProjectProvider>
      <SettingsSidebar />
      <Outlet />
      <FileViewer backTo="Settings" />
    </DeleteProjectProvider>
  ),
});
