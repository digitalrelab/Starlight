import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Suspense } from "react";
import { DeleteProjectProvider } from "#renderer/features/agent/delete-project.tsx";
import { FileViewer } from "#renderer/features/viewer/file-viewer.tsx";
import { SettingsSidebar } from "#renderer/features/settings/settings-sidebar.tsx";

export const Route = createFileRoute("/settings")({
  loader: ({ context: { queryClient, queries } }) => queryClient.ensureQueryData(queries.projects()),
  component: () => (
    <DeleteProjectProvider>
      <SettingsSidebar />
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
      <FileViewer backTo="Settings" />
    </DeleteProjectProvider>
  ),
});
