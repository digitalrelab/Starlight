import { createFileRoute, redirect } from "@tanstack/react-router";
import { latestProjectIn, projectDestination } from "#renderer/features/projects/project-memory.ts";
import { Welcome } from "#renderer/features/welcome/welcome.tsx";

export const Route = createFileRoute("/")({
  loader: async ({ context: { queryClient, queries } }) => {
    const project = latestProjectIn(await queryClient.ensureQueryData(queries.projects()));
    if (project) throw redirect({ ...projectDestination(project.id), replace: true });
    await queryClient.ensureQueryData(queries.suggestedFolders());
  },
  component: Welcome,
});
