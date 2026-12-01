import type { Project } from "@starlight/client";
import { rankMatches } from "@starlight/ui";
import { byRecentUse } from "#renderer/features/projects/project-memory.ts";
import { compareUrgency, needsAttention, type ProjectStatuses } from "./chat-status.ts";

interface Search {
  readonly projects: ReadonlyArray<Project>;
  readonly statuses: ProjectStatuses;
  readonly currentId: string | undefined;
  readonly query: string;
}

export const findProjects = ({ projects, statuses, currentId, query }: Search) => {
  const statusOf = ({ id }: Project) => statuses[id] ?? "idle";
  const needsYou = (project: Project) => needsAttention(statusOf(project));
  const listed = query === "" ? projects.filter(({ id }) => id !== currentId) : projects;
  const found = rankMatches(byRecentUse(listed), query, { keys: ["name"], matchAt: "anywhere" });
  return {
    needingYou: found.filter(needsYou).toSorted((a, b) => compareUrgency(statusOf(a), statusOf(b))),
    others: found.filter((project) => !needsYou(project)),
  };
};
