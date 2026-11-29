import type { Project } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useMatch, useParams } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";
import { useLatestProject } from "./project-memory.ts";

export const useCurrentProject = (): Project | null => {
  const { queries } = useStarlight();
  const { projectId } = useParams({ strict: false });
  const inApp = useMatch({ from: "/_app", shouldThrow: false, select: () => true }) === true;
  const { data: projects = [] } = useQuery(queries.projects());
  const latest = useLatestProject(projects);

  if (projectId !== undefined) return projects.find(({ id }) => id === projectId) ?? null;
  return inApp ? (latest ?? null) : null;
};
