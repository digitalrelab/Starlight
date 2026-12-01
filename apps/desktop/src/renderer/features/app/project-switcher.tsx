import type { Project } from "@starlight/client";
import { IconButton } from "@starlight/ui";
import {
  type AttentionStatus,
  isAttentionStatus,
  mostUrgent,
  useOtherProjectStatuses,
} from "#renderer/features/agent/chat-status.ts";
import { AttentionDot } from "#renderer/features/agent/status-mark.tsx";
import {
  openProjectSwitcher,
  PROJECT_SWITCHER_SHORTCUT,
} from "#renderer/features/navigation/command-palette.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";

const LABEL = "Switch Project";

const ATTENTION_LABELS: Record<AttentionStatus, string> = {
  waiting: `${LABEL} (another needs your OK)`,
  failed: `${LABEL} (another has a failed reply)`,
  interrupted: `${LABEL} (another has an interrupted reply)`,
  unread: `${LABEL} (another has an unread reply)`,
};

export const ProjectSwitcher = ({ project }: { readonly project: Project }) => {
  const urgent = mostUrgent(useOtherProjectStatuses(project.id));
  const attention = isAttentionStatus(urgent) ? urgent : undefined;

  return (
    <span className="relative inline-flex">
      <IconButton
        icon={<ProjectAvatar project={project} />}
        label={attention ? ATTENTION_LABELS[attention] : LABEL}
        shortcut={PROJECT_SWITCHER_SHORTCUT}
        onClick={openProjectSwitcher}
      />
      {attention ? <AttentionDot status={attention} /> : null}
    </span>
  );
};
