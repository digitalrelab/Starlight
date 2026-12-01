import { Breadcrumbs } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment } from "react";
import { DeleteProject } from "#renderer/features/agent/delete-project.tsx";
import { NotesSettings } from "#renderer/features/notes/notes-settings.tsx";
import { ProjectSettings } from "#renderer/features/projects/project-settings.tsx";
import { SettingsContent } from "#renderer/features/settings/settings-page.tsx";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

export const Route = createFileRoute("/settings/projects/$projectId")({
  loader: ({ context: { queryClient, queries }, params }) =>
    Promise.all([
      queryClient.ensureQueryData(queries.project(params.projectId)),
      queryClient.ensureQueryData(queries.chats()),
      queryClient.ensureQueryData(queries.notesFolder(params.projectId)),
    ]),
  component: Settings,
});

function Settings() {
  const { projectId } = Route.useParams();
  const { queries } = useStarlight();
  const { data: project } = useSuspenseQuery(queries.project(projectId));
  return (
    <>
      <PageHeader>
        <Breadcrumbs.Root>
          <Breadcrumbs.Item render={<Link to="/settings/projects" activeOptions={{ exact: true }} />}>
            Projects
          </Breadcrumbs.Item>
          <Breadcrumbs.Item
            render={
              <Link
                to="/settings/projects/$projectId"
                params={{ projectId }}
                activeOptions={{ exact: true }}
              />
            }
          >
            {project.name}
          </Breadcrumbs.Item>
        </Breadcrumbs.Root>
      </PageHeader>
      <SettingsContent>
        <Fragment key={projectId}>
          <ProjectSettings project={project} />
          <NotesSettings project={project} />
          <DeleteProject project={project} />
        </Fragment>
      </SettingsContent>
    </>
  );
}
