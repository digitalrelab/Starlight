import type { Project } from "@starlight/client";
import { rankMatches } from "@starlight/ui";
import { byRecentUse } from "#renderer/features/projects/project-memory.ts";
import { compareUrgency, needsAttention, otherProjectStatuses } from "./chat-status.ts";
import type { HeldChats } from "./use-held-chats.ts";

interface Search {
  readonly projects: ReadonlyArray<Project>;
  readonly chats: HeldChats;
  readonly currentId: string | undefined;
  readonly query: string;
}

export const findProjects = ({ projects, chats, currentId, query }: Search) => {
  const latest = otherProjectStatuses(chats.latest, currentId);
  const held = otherProjectStatuses(chats.held, currentId);
  const heldStatus = ({ id }: Project) => held[id] ?? "idle";
  const isUrgent = (project: Project) => needsAttention(heldStatus(project));
  const withStatus = (project: Project) => ({ project, status: latest[project.id] });

  const listed = query === "" ? projects.filter(({ id }) => id !== currentId) : projects;
  const found = rankMatches(byRecentUse(listed), query, { keys: ["name"], matchAt: "anywhere" });
  return {
    needsYou: found
      .filter(isUrgent)
      .toSorted((a, b) => compareUrgency(heldStatus(a), heldStatus(b)))
      .map(withStatus),
    others: found.filter((project) => !isUrgent(project)).map(withStatus),
  };
};

export type FoundProject = ReturnType<typeof findProjects>["others"][number];
