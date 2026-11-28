import type { Project } from "@starlight/client";
import { useStore } from "@starlight/store";
import { useQuery } from "@tanstack/react-query";
import { useMatch, useParams } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";
import { latestProject } from "./project-memory.ts";

export const useCurrentProject = (): Project | null => {
  const { queries } = useStarlight();
  const { projectId } = useParams({ strict: false });
  const inApp = useMatch({ from: "/_app", shouldThrow: false, select: () => true }) === true;
  const latest = useStore(latestProject);
  const { data: projects = [] } = useQuery(queries.projects());

  const find = (id: string | undefined) => projects.find((project) => project.id === id);
  const entered = inApp ? (find(latest) ?? projects[0]) : undefined;
  return (projectId === undefined ? entered : find(projectId)) ?? null;
};
