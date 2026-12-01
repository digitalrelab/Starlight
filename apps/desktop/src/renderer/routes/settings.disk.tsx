import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ProjectCopies } from "#renderer/features/agent/project-copies.tsx";
import { DiskBreakdown } from "#renderer/features/settings/disk-breakdown.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/disk")({
  loader: ({ context: { queryClient, queries } }) => queryClient.ensureQueryData(queries.diskUsage()),
  component: Disk,
});

function Disk() {
  const { queries } = useStarlight();
  const { data: usage } = useSuspenseQuery(queries.diskUsage());
  return (
    <SettingsPage title="Disk">
      <DiskBreakdown usage={usage} />
      <ProjectCopies />
    </SettingsPage>
  );
}
