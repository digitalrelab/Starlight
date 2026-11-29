import type { Project } from "@starlight/client";

export const projectName = (projects: ReadonlyArray<Project>, projectId: string | null) =>
  projects.find(({ id }) => id === projectId)?.name;
