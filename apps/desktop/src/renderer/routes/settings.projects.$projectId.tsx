import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ProjectSettings } from "#renderer/features/projects/project-settings.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
import { PageError } from "#renderer/features/shell/page-error.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/projects/$projectId")({
  loader: ({ context: { queryClient, queries }, params }) =>
    queryClient.ensureQueryData(queries.project(params.projectId)),
  component: Settings,
  errorComponent: PageError,
});

function Settings() {
  const { projectId } = Route.useParams();
  const { queries } = useStarlight();
  const { data: project } = useSuspenseQuery(queries.project(projectId));
  return (
    <SettingsPage title={project.name}>
      <ProjectSettings project={project} />
    </SettingsPage>
  );
}
