import type { Project } from "@starlight/client";
import { IconButton } from "@starlight/ui";
import { type AttentionStatus, useOtherProjectAttention } from "#renderer/features/agent/chat-status.ts";
import { AttentionDot } from "#renderer/features/agent/status-mark.tsx";
import {
  openProjectSwitcher,
  PROJECT_SWITCHER_SHORTCUT,
} from "#renderer/features/navigation/command-palette.ts";
import { PROJECT_SWITCHER } from "#shared/menu-commands.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";

const LABEL = PROJECT_SWITCHER.label;

const ATTENTION_LABELS: Record<AttentionStatus, string> = {
  waiting: `${LABEL} (another needs your OK)`,
  asking: `${LABEL} (another has a question)`,
  failed: `${LABEL} (another has a failed reply)`,
  interrupted: `${LABEL} (another has an interrupted reply)`,
  unread: `${LABEL} (another has an unread reply)`,
};

export const ProjectSwitcher = ({ project }: { readonly project: Project }) => {
  const attention = useOtherProjectAttention(project.id);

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
