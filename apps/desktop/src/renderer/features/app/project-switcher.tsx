import type { Project } from "@starlight/client";
import { useStore } from "@starlight/store";
import { IconButton, Menu } from "@starlight/ui";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { Channel } from "#shared/channels.ts";
import { PROJECT_SWITCHER_KEY } from "#shared/menu-keys.ts";
import {
  type AttentionStatus,
  mostUrgent,
  useOtherProjectStatuses,
} from "#renderer/features/agent/chat-status.ts";
import { ProjectMenu } from "#renderer/features/agent/project-menu.tsx";
import { AttentionDot } from "#renderer/features/agent/status-mark.tsx";
import { defineLauncher } from "#renderer/features/navigation/launchers.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { projectDestination } from "#renderer/features/projects/project-memory.ts";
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
  const statuses = useOtherProjectStatuses(project.id);
  const urgent = mostUrgent(Object.values(statuses));
  const attention = urgent === "replying" ? undefined : urgent;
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
    <ProjectMenu
      project={project}
      open={useStore(isOpen)}
      onOpenChange={isOpen.set}
      onPreload={(projectId) => void router.preloadRoute(projectDestination(projectId))}
      onChoose={(projectId) => void navigate(projectDestination(projectId))}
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
    </ProjectMenu>
  );
};
