import type { Project } from "@starlight/client";
import type { CommandItem } from "@starlight/ui";
import { useNavigate } from "@tanstack/react-router";
import { isAttentionStatus } from "#renderer/features/agent/chat-status.ts";
import { findProjects } from "#renderer/features/agent/find-projects.ts";
import { STATUS_LABELS, STATUS_NOTICES } from "#renderer/features/agent/status-looks.ts";
import type { HeldChats } from "#renderer/features/agent/use-held-chats.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { projectDestination } from "#renderer/features/projects/project-memory.ts";

const OTHER_PROJECT_ROWS = 5;

export const useProjectItems = (
  projects: ReadonlyArray<Project>,
  chats: HeldChats,
  currentId: string | undefined,
  query: string,
): ReadonlyArray<CommandItem> => {
  const navigate = useNavigate();
  const { alerting, others } = findProjects({ projects, chats, currentId, query });
  const shown = query === "" ? others.slice(0, OTHER_PROJECT_ROWS) : others;
  return [...alerting, ...shown].map(({ project, active }) => ({
    key: project.id,
    label: project.name,
    notice: active && (
      <span className={STATUS_NOTICES[active.status]?.color}>{STATUS_LABELS[active.status]}</span>
    ),
    emphasized: isAttentionStatus(active?.status),
    leading: <ProjectAvatar project={project} />,
    run: () => navigate(projectDestination(project.id)),
  }));
};
