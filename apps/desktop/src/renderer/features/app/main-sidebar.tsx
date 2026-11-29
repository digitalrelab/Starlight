import { FolderAddIcon } from "@hugeicons-pro/core-stroke-rounded";
import { NavItem } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { UpdateButton } from "#renderer/features/updates/update-button.tsx";
import { ProjectSwitcher } from "#renderer/features/projects/project-switcher.tsx";
import { useCurrentProject } from "#renderer/features/projects/use-current-project.ts";
import { useCreateProject } from "#renderer/features/projects/use-create-project.ts";
import { SettingsButton } from "#renderer/features/shell/settings-button.tsx";
import { Sidebar } from "#renderer/features/shell/sidebar.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { AgentNavItem } from "./agent-nav-item.tsx";
import { FilesNavItem } from "./files-nav-item.tsx";
import { FavoritesNav } from "./favorites-nav.tsx";
import { ProjectChats } from "./project-chats.tsx";

export const MainSidebar = () => {
  const { queries } = useStarlight();
  const { data: projects } = useSuspenseQuery(queries.projects());
  const project = useCurrentProject();
  const createProject = useCreateProject();
  const [viewport, setViewport] = useState<HTMLElement | null>(null);

  return (
    <Sidebar
      viewportRef={setViewport}
      footer={
        <>
          {project ? <ProjectSwitcher project={project} /> : null}
          <SettingsButton />
          <UpdateButton className="ml-auto" />
        </>
      }
    >
      <div className="flex flex-col gap-1">
        {projects.length > 0 ? <AgentNavItem /> : null}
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
