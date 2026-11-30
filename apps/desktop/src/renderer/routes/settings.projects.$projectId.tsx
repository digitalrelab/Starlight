import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Fragment } from "react";
import { DeleteProject } from "#renderer/features/agent/delete-project.tsx";
import { NotesSettings } from "#renderer/features/notes/notes-settings.tsx";
import { ProjectSettings } from "#renderer/features/projects/project-settings.tsx";
import { SettingsPage } from "#renderer/features/settings/settings-page.tsx";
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
    <SettingsPage title={project.name}>
      <Fragment key={projectId}>
        <ProjectSettings project={project} />
        <NotesSettings project={project} />
        <DeleteProject project={project} />
      </Fragment>
    </SettingsPage>
  );
}
