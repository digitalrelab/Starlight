import { FolderAddIcon } from "@hugeicons-pro/core-stroke-rounded";
import { NavItem } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { UpdateButton } from "#renderer/features/updates/update-button.tsx";
import { ProjectSwitcher } from "#renderer/features/projects/project-switcher.tsx";
import { useCreateProject } from "#renderer/features/projects/use-create-project.ts";
import { SettingsButton } from "#renderer/features/shell/settings-button.tsx";
import { Sidebar } from "#renderer/features/shell/sidebar.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { AgentNavItem } from "./agent-nav-item.tsx";
import { FilesNavItem } from "./files-nav-item.tsx";
import { FavoritesNav } from "./favorites-nav.tsx";
import { ProjectChats } from "./project-chats.tsx";

export const MainSidebar = ({ activeProjectId }: { readonly activeProjectId: string | null }) => {
  const { queries } = useStarlight();
  const { data: projects } = useSuspenseQuery(queries.projects());
  const createProject = useCreateProject();
  const project = projects.find(({ id }) => id === activeProjectId);

  return (
    <Sidebar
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
          <ProjectChats projectId={project.id} />
        </>
      ) : null}
    </Sidebar>
  );
};
