import type { CommandItem } from "@starlight/ui";
import { isAttentionStatus } from "#renderer/features/agent/chat-status.ts";
import {
  findProjects,
  type FoundProject,
  type ProjectSearch,
} from "#renderer/features/agent/find-projects.ts";
import { StatusMark } from "#renderer/features/agent/status-mark.tsx";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { projectDestination } from "#renderer/features/projects/project-memory.ts";
import { usePageProjectId } from "#renderer/features/projects/use-current-project.ts";
import { useLinkActions } from "./use-link-actions.ts";

export const useProjectItems = (search: Omit<ProjectSearch, "currentId">) => {
  const currentId = usePageProjectId();
  const linkActions = useLinkActions();
  const { alerting, others } = findProjects({ ...search, currentId });
  const itemOf = ({ project, activity }: FoundProject): CommandItem => ({
    key: project.id,
    label: project.name,
    notice: activity && <span className="text-subtle">{activity.chat.title}</span>,
    emphasized: isAttentionStatus(activity?.status),
    leading: <ProjectAvatar project={project} />,
    trailing: activity && <StatusMark status={activity.status} />,
    selected: project.id === currentId,
    ...linkActions(activity ? chatLink(activity.chat) : projectDestination(project.id)),
  });
  return { alerting: alerting.map(itemOf), others: others.map(itemOf) };
};
