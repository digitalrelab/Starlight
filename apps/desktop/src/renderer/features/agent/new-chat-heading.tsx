import { ArrowDown01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { Icon, Menu } from "@starlight/ui";
import { useRouter } from "@tanstack/react-router";
import { useRef } from "react";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { ProjectMenu } from "./project-menu.tsx";

interface Props {
  readonly project: Project;
  readonly disabled: boolean;
  readonly onMove: (projectId: string) => void;
}

export const NewChatHeading = ({ project, disabled, onMove }: Props) => {
  const router = useRouter();
  const moved = useRef(false);

  return (
    <h1 className="text-center text-2xl font-medium text-balance text-subtle">
      What do you want to work on in{" "}
      <span className="inline-flex max-w-full items-baseline">
        <ProjectMenu
          project={project}
          finalFocus={() => (moved.current ? false : null)}
          onPreload={(projectId) => void router.preloadRoute(newChatLink(projectId))}
          onChoose={(projectId) => {
            if (projectId === project.id) return;
            moved.current = true;
            onMove(projectId);
          }}
        >
          <Menu.Trigger
            disabled={disabled}
            className="-my-0.5 -mr-0.5 -ml-1.5 inline-flex min-w-0 items-center gap-1 rounded-md py-0.5 pr-1 pl-1.5 text-default focus-ring highlighted:bg-neutral-subtle-hovered"
          >
            <span className="truncate">{project.name}</span>
            <Icon icon={ArrowDown01Icon} size={16} className="shrink-0 text-subtlest" />
          </Menu.Trigger>
        </ProjectMenu>
        ?
      </span>
    </h1>
  );
};
