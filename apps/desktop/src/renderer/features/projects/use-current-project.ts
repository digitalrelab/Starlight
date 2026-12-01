import type { Project } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";
import { useLatestProject } from "./project-memory.ts";

const useProjects = (): ReadonlyArray<Project> => {
  const { queries } = useStarlight();
  return useQuery(queries.projects()).data ?? [];
};

const useProject = (projectId: string | undefined): Project | null =>
  useProjects().find(({ id }) => id === projectId) ?? null;

export const useCurrentProject = () => useProject(useParams({ strict: false }).projectId);

export const usePageProjectId = () =>
  useParams({ from: "/_app/p/$projectId", shouldThrow: false })?.projectId;

export const usePageProject = () => useProject(usePageProjectId());

export const useCurrentOrLatestProject = (): Project | null => {
  const current = useCurrentProject();
  const latest = useLatestProject(useProjects());
  return current ?? latest ?? null;
};
