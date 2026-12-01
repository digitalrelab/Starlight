import type { Project } from "@starlight/client";
import { useStore } from "@starlight/store";
import { cn, Menu, pickerTrigger } from "@starlight/ui";
import { useNavigate } from "@tanstack/react-router";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { type ChatDraft, isDraftElsewhere, moveDraftChat } from "./chat-drafts.ts";
import { ProjectMenu } from "./project-menu.tsx";

interface Props {
  readonly project: Project;
  readonly draft: ChatDraft;
}

export const ProjectPicker = ({ project, draft }: Props) => {
  const navigate = useNavigate();
  const sending = useStore(draft.sending);

  const move = (projectId: string) => {
    if (projectId === project.id || draft.sending.get()) return;
    moveDraftChat(draft.id, projectId);
    void navigate({ ...newChatLink(projectId, draft.id), replace: true });
  };

  return (
    <ProjectMenu
      project={project}
      finalFocus={() => (isDraftElsewhere(draft.id, project.id) ? false : null)}
      linkTo={newChatLink}
      onChoose={move}
    >
      <Menu.Trigger disabled={sending} className={cn(pickerTrigger, "max-w-full text-base")}>
        <ProjectAvatar project={project} />
        <span className="truncate">{project.name}</span>
      </Menu.Trigger>
    </ProjectMenu>
  );
};
