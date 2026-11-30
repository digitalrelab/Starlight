import { FolderAddIcon, Settings02Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { useStore } from "@starlight/store";
import { Icon, IconButton, Menu } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { Channel } from "#shared/channels.ts";
import { PROJECT_SWITCHER_KEY } from "#shared/menu-keys.ts";
import {
  type AttentionStatus,
  mostUrgent,
  useOtherProjectStatuses,
} from "#renderer/features/agent/chat-status.ts";
import { AttentionDot, StatusMark } from "#renderer/features/agent/status-mark.tsx";
import { defineLauncher } from "#renderer/features/navigation/launchers.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { byRecentUse, projectDestination } from "#renderer/features/projects/project-memory.ts";
import { useCreateProject } from "#renderer/features/projects/use-create-project.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";

const SHORTCUT = ["Meta", PROJECT_SWITCHER_KEY];

const LABEL = "Switch Project";

const ATTENTION_LABELS: Record<AttentionStatus, string> = {
  waiting: `${LABEL} (another needs your OK)`,
  failed: `${LABEL} (another has a failed reply)`,
  interrupted: `${LABEL} (another has an interrupted reply)`,
  unread: `${LABEL} (another has an unread reply)`,
};

const isOpen = defineLauncher();

export const ProjectSwitcher = ({ project }: { readonly project: Project }) => {
  const { queries } = useStarlight();
  const { data: projects } = useSuspenseQuery(queries.projects());
  const statuses = useOtherProjectStatuses(project.id);
  const urgent = mostUrgent(Object.values(statuses));
  const attention = urgent === "replying" ? undefined : urgent;
  const createProject = useCreateProject();
  const navigate = useNavigate();
  const router = useRouter();

  useEffect(() => {
    const stop = onMainMessage(Channel.projectSwitcher, () => isOpen.set(!isOpen.get()));
    return () => {
      stop();
      isOpen.set(false);
    };
  }, []);

  return (
    <Menu.Root
      open={useStore(isOpen)}
      onOpenChange={isOpen.set}
      onItemHighlighted={(item) => {
        const projectId = item?.dataset["projectId"];
        if (projectId) void router.preloadRoute(projectDestination(projectId));
      }}
    >
      <span className="relative inline-flex">
        <Menu.Trigger
          render={
            <IconButton
              icon={<ProjectAvatar project={project} />}
              label={attention ? ATTENTION_LABELS[attention] : LABEL}
              shortcut={SHORTCUT}
            />
          }
        />
        {attention ? <AttentionDot status={attention} /> : null}
      </span>
      <Menu.Popup>
        {byRecentUse(projects).map((candidate) => {
          const status = statuses[candidate.id];
          return (
            <Menu.Item
              key={candidate.id}
              icon={<ProjectAvatar project={candidate} />}
              data-project-id={candidate.id}
              onClick={() => void navigate(projectDestination(candidate.id))}
            >
              <span className="min-w-0 flex-1 truncate">{candidate.name}</span>
              <span className="grid size-4 shrink-0 place-items-center">
                {candidate.id === project.id ? <Icon icon={Tick02Icon} size={14} /> : null}
                {status ? <StatusMark status={status} /> : null}
              </span>
            </Menu.Item>
          );
        })}
        <Menu.Separator />
        <Menu.Item
          icon={Settings02Icon}
          onClick={() =>
            void navigate({ to: "/settings/projects/$projectId", params: { projectId: project.id } })
          }
        >
          Project Settings
        </Menu.Item>
        <Menu.Item icon={FolderAddIcon} onClick={createProject.run} disabled={createProject.pending}>
          New Project…
        </Menu.Item>
      </Menu.Popup>
    </Menu.Root>
  );
};
