import { FolderAddIcon } from "@hugeicons-pro/core-stroke-rounded";
import { NavItem } from "@starlight/ui";
import { useState } from "react";
import { UpdateButton } from "#renderer/features/updates/update-button.tsx";
import { useCurrentProject } from "#renderer/features/projects/use-current-project.ts";
import { useCreateProject } from "#renderer/features/projects/use-create-project.ts";
import { SettingsButton } from "#renderer/features/shell/settings-button.tsx";
import { Sidebar } from "#renderer/features/shell/sidebar.tsx";
import { UsageButton } from "#renderer/features/usage/usage-button.tsx";
import { AgentNavItem } from "./agent-nav-item.tsx";
import { FilesNavItem } from "./files-nav-item.tsx";
import { FavoritesNav } from "./favorites-nav.tsx";
import { ProjectChats } from "./project-chats.tsx";
import { ProjectSwitcher } from "./project-switcher.tsx";
import { useIsAgentOrChatPage } from "./use-is-agent-or-chat-page.ts";

export const MainSidebar = () => {
  const project = useCurrentProject();
  const createProject = useCreateProject();
  const isAgentOrChatPage = useIsAgentOrChatPage();
  const [viewport, setViewport] = useState<HTMLElement | null>(null);

  return (
    <Sidebar
      viewportRef={setViewport}
      footer={
        <>
          {project ? <ProjectSwitcher project={project} /> : null}
          <SettingsButton />
          {isAgentOrChatPage ? <UsageButton /> : null}
          <UpdateButton className="ml-auto" />
        </>
      }
    >
      <div className="flex flex-col gap-1">
        {project ? (
          <>
            <AgentNavItem projectId={project.id} />
            <FilesNavItem projectId={project.id} />
          </>
        ) : (
          <NavItem icon={FolderAddIcon} onClick={createProject.run} disabled={createProject.pending}>
            New Project…
          </NavItem>
        )}
      </div>
      {project ? (
        <>
          <FavoritesNav project={project} />
          <ProjectChats projectId={project.id} viewport={viewport} />
        </>
      ) : null}
    </Sidebar>
  );
};
