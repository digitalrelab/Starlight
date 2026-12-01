import { ArrowDown01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { useStore } from "@starlight/store";
import { Icon, Menu } from "@starlight/ui";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { type ChatDraft, isDraftElsewhere, moveDraftChat } from "./chat-drafts.ts";
import { ProjectMenu } from "./project-menu.tsx";

interface Props {
  readonly project: Project;
  readonly draft: ChatDraft;
}

export const NewChatHeading = ({ project, draft }: Props) => {
  const navigate = useNavigate();
  const router = useRouter();
  const sending = useStore(draft.sending);

  const move = (projectId: string) => {
    if (projectId === project.id || draft.sending.get()) return;
    moveDraftChat(draft.id, projectId);
    void navigate({ ...newChatLink(projectId, draft.id), replace: true });
  };

  return (
    <h1 className="text-center text-2xl font-medium text-balance text-subtle">
      What do you want to work on in{" "}
      <span className="inline-flex max-w-full items-baseline">
        <ProjectMenu
          project={project}
          finalFocus={() => (isDraftElsewhere(draft.id, project.id) ? false : null)}
          onPreload={(projectId) => void router.preloadRoute(newChatLink(projectId))}
          onChoose={move}
        >
          <Menu.Trigger
            disabled={sending}
            className="-my-0.5 -mr-0.5 -ml-1.5 inline-flex min-w-0 items-center gap-1 rounded-md py-0.5 pr-1 pl-1.5 text-default focus-ring highlighted:bg-neutral-subtle-hovered"
          >
            <span className="truncate">{project.name}</span>
            <Icon icon={ArrowDown01Icon} className="text-subtlest" />
          </Menu.Trigger>
        </ProjectMenu>
        ?
      </span>
    </h1>
  );
};
