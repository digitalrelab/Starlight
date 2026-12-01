import type { Project } from "@starlight/client";
import { rankMatches } from "@starlight/ui";
import { byRecentUse } from "#renderer/features/projects/project-memory.ts";
import { compareUrgency, isAttentionStatus, otherProjectActivity } from "./chat-status.ts";
import type { HeldChats } from "./use-held-chats.ts";

export interface ProjectSearch {
  readonly projects: ReadonlyArray<Project>;
  readonly chats: HeldChats;
  readonly currentId: string | undefined;
  readonly query: string;
}

export const findProjects = ({ projects, chats, currentId, query }: ProjectSearch) => {
  const latest = otherProjectActivity(chats.latest, currentId);
  const held = otherProjectActivity(chats.held, currentId);
  const withActivity = (project: Project) => ({ project, activity: latest[project.id] });

  const listed = query === "" ? projects.filter(({ id }) => id !== currentId) : projects;
  const found = rankMatches(byRecentUse(listed), query, { keys: ["name"], matchAt: "anywhere" });
  const alerting = found.flatMap((project) => {
    const status = held[project.id]?.status;
    return isAttentionStatus(status) ? [{ project, status }] : [];
  });
  return {
    alerting: alerting
      .toSorted((a, b) => compareUrgency(a.status, b.status))
      .map(({ project }) => withActivity(project)),
    others: found.filter(({ id }) => !isAttentionStatus(held[id]?.status)).map(withActivity),
  };
};

export type FoundProject = ReturnType<typeof findProjects>["others"][number];
