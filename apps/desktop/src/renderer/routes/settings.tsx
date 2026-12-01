import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Suspense } from "react";
import { DeleteChatsProvider } from "#renderer/features/agent/delete-chats.tsx";
import { DeleteProjectProvider } from "#renderer/features/agent/delete-project.tsx";
import { FileViewer } from "#renderer/features/viewer/file-viewer.tsx";
import { SettingsSidebar } from "#renderer/features/settings/settings-sidebar.tsx";

export const Route = createFileRoute("/settings")({
  component: () => (
    <DeleteProjectProvider>
      <DeleteChatsProvider>
        <SettingsSidebar />
        <Suspense fallback={null}>
          <Outlet />
        </Suspense>
        <FileViewer backTo="Settings" />
      </DeleteChatsProvider>
    </DeleteProjectProvider>
  ),
});
