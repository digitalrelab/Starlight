import { FolderAddIcon } from "@hugeicons-pro/core-stroke-rounded";
import { NavItem } from "@starlight/ui";
import { useState } from "react";
import { UpdateButton } from "#renderer/features/updates/update-button.tsx";
import { ProjectSwitcher } from "#renderer/features/projects/project-switcher.tsx";
import { useCurrentProject } from "#renderer/features/projects/use-current-project.ts";
import { useCreateProject } from "#renderer/features/projects/use-create-project.ts";
import { SettingsButton } from "#renderer/features/shell/settings-button.tsx";
import { Sidebar } from "#renderer/features/shell/sidebar.tsx";
import { AgentNavItem } from "./agent-nav-item.tsx";
import { FilesNavItem } from "./files-nav-item.tsx";
import { FavoritesNav } from "./favorites-nav.tsx";
import { ProjectChats } from "./project-chats.tsx";

export const MainSidebar = () => {
  const project = useCurrentProject();
  const createProject = useCreateProject();
  const [viewport, setViewport] = useState<HTMLElement | null>(null);

  return (
    <Sidebar
      viewportRef={setViewport}
      footer={
        <>
          {project ? <ProjectSwitcher project={project} createProject={createProject} /> : null}
          <SettingsButton />
          <UpdateButton className="ml-auto" />
        </>
      }
    >
      {createProject.error ? <p className="px-2 text-sm text-danger">{createProject.error.message}</p> : null}
      <div className="flex flex-col gap-1">
        <AgentNavItem />
        {project ? (
          <FilesNavItem projectId={project.id} />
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
