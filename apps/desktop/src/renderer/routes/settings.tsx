import { createFileRoute, Outlet } from "@tanstack/react-router";
import { SettingsSidebar } from "#renderer/features/settings/settings-sidebar.tsx";

export const Route = createFileRoute("/settings")({
  loader: ({ context: { queryClient, queries } }) => queryClient.ensureQueryData(queries.projects()),
  component: () => (
    <>
      <SettingsSidebar />
      <Outlet />
    </>
  ),
});
