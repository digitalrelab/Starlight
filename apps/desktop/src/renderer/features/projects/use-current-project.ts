import type { Project } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";
import { useLatestProject } from "./project-memory.ts";

const useProjects = (): ReadonlyArray<Project> => {
  const { queries } = useStarlight();
  return useQuery(queries.projects()).data ?? [];
};

export const useCurrentProject = (): Project | null => {
  const { projectId } = useParams({ strict: false });
  return useProjects().find(({ id }) => id === projectId) ?? null;
};

export const useCurrentOrLatestProject = (): Project | null => {
  const current = useCurrentProject();
  const latest = useLatestProject(useProjects());
  return current ?? latest ?? null;
};
