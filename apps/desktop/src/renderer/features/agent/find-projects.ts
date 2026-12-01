import type { Project } from "@starlight/client";
import { rankMatches } from "@starlight/ui";
import { byRecentUse } from "#renderer/features/projects/project-memory.ts";
import { compareUrgency, isAttentionStatus, otherProjectChats } from "./chat-status.ts";
import type { HeldChats } from "./use-held-chats.ts";

interface Search {
  readonly projects: ReadonlyArray<Project>;
  readonly chats: HeldChats;
  readonly currentId: string | undefined;
  readonly query: string;
}

export const findProjects = ({ projects, chats, currentId, query }: Search) => {
  const latest = otherProjectChats(chats.latest, currentId);
  const held = otherProjectChats(chats.held, currentId);
  const withActive = (project: Project) => ({ project, active: latest[project.id] });

  const listed = query === "" ? projects.filter(({ id }) => id !== currentId) : projects;
  const found = rankMatches(byRecentUse(listed), query, { keys: ["name"], matchAt: "anywhere" });
  const alerting = found.flatMap((project) => {
    const status = held[project.id]?.status;
    return isAttentionStatus(status) ? [{ project, status }] : [];
  });
  return {
    alerting: alerting
      .toSorted((a, b) => compareUrgency(a.status, b.status))
      .map(({ project }) => withActive(project)),
    others: found.filter(({ id }) => !isAttentionStatus(held[id]?.status)).map(withActive),
  };
};

export type FoundProject = ReturnType<typeof findProjects>["others"][number];
