import { FolderAddIcon, Navigation03Icon, Settings01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, NavItem } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { NewChatNavItem } from "#renderer/features/agent/new-chat-nav-item.tsx";
import { FilesNavItem } from "#renderer/features/browser/files-nav-item.tsx";
import { FavoritesNav } from "#renderer/features/favorites/favorites-nav.tsx";
import { UpdateButton } from "#renderer/features/updates/update-button.tsx";
import { ProjectChats } from "#renderer/features/projects/project-chats.tsx";
import { ProjectSwitcher } from "#renderer/features/projects/project-switcher.tsx";
import { useCreateProject } from "#renderer/features/projects/use-create-project.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { Sidebar } from "./sidebar.tsx";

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
          <IconButton icon={Settings01Icon} label="Settings" render={<Link to="/settings" />} />
          <IconButton icon={Navigation03Icon} label="Agent" render={<Link to="/agent" />} />
          <UpdateButton className="ml-auto" />
        </>
      }
    >
      {createProject.error ? <p className="px-2 text-sm text-danger">{createProject.error.message}</p> : null}
      {project ? (
        <>
          <div className="flex flex-col gap-1">
            <FilesNavItem projectId={project.id} />
            <NewChatNavItem projectId={project.id} />
          </div>
          <FavoritesNav projectId={project.id} />
          <ProjectChats projectId={project.id} />
        </>
      ) : (
        <NavItem icon={FolderAddIcon} onClick={createProject.run} disabled={createProject.pending}>
          New Project…
        </NavItem>
      )}
    </Sidebar>
  );
};
