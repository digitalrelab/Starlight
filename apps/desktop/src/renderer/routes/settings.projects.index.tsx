import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ProjectList } from "#renderer/features/projects/project-list.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/projects/")({
  loader: ({ context: { queryClient, queries } }) => queryClient.ensureQueryData(queries.projects()),
  component: Projects,
});

function Projects() {
  const { queries } = useStarlight();
  const { data: projects } = useSuspenseQuery(queries.projects());
  return (
    <SettingsPage title="Projects">
      <ProjectList projects={projects} />
    </SettingsPage>
  );
}
