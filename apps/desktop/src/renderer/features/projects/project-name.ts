import type { Project } from "@starlight/client";

export const NO_PROJECT = "No project";

export const projectName = (projects: ReadonlyArray<Project>, projectId: string | null) =>
  projects.find(({ id }) => id === projectId)?.name ?? NO_PROJECT;
