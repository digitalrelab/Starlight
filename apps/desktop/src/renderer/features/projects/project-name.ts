import type { Project } from "@starlight/client";

export const projectName = (projects: ReadonlyArray<Project>, projectId: string) =>
  projects.find(({ id }) => id === projectId)?.name;
