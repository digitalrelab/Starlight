import type { Project } from "@starlight/client";
import type { CommandItem } from "@starlight/ui";
import { useNavigate } from "@tanstack/react-router";
import { needsAttention, useOtherProjectStatuses } from "#renderer/features/agent/chat-status.ts";
import { findProjects } from "#renderer/features/agent/find-projects.ts";
import { STATUS_LABELS, STATUS_NOTICES } from "#renderer/features/agent/status-looks.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { projectDestination } from "#renderer/features/projects/project-memory.ts";

const OTHER_PROJECT_ROWS = 5;

export const useProjectItems = (
  projects: ReadonlyArray<Project>,
  currentId: string | undefined,
  query: string,
): ReadonlyArray<CommandItem> => {
  const navigate = useNavigate();
  const statuses = useOtherProjectStatuses(currentId);
  const { needingYou, others } = findProjects({ projects, statuses, currentId, query });
  const shown = query === "" ? others.slice(0, OTHER_PROJECT_ROWS) : others;
  return [...needingYou, ...shown].map((project) => {
    const status = statuses[project.id];
    return {
      key: project.id,
      label: project.name,
      notice: status && <span className={STATUS_NOTICES[status]?.color}>{STATUS_LABELS[status]}</span>,
      emphasized: status !== undefined && needsAttention(status),
      leading: <ProjectAvatar project={project} />,
      run: () => navigate(projectDestination(project.id)),
    };
  });
};
