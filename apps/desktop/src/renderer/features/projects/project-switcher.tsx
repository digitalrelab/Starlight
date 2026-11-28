import { FolderAddIcon, Settings02Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { Icon, IconButton, Menu } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { Channel } from "#shared/channels.ts";
import { PROJECT_SWITCHER_KEY } from "#shared/project-switcher.ts";
import { defineLauncher } from "#renderer/features/navigation/launchers.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";
import { useStore } from "#renderer/lib/store.ts";
import { ProjectAvatar } from "./project-avatar.tsx";
import { byRecentUse, projectDestination } from "./project-memory.ts";
import type { CreateProject } from "./use-create-project.ts";

const SHORTCUT = ["Meta", PROJECT_SWITCHER_KEY];

const isOpen = defineLauncher();

interface Props {
  readonly project: Project;
  readonly createProject: CreateProject;
}

export const ProjectSwitcher = ({ project, createProject }: Props) => {
  const { queries } = useStarlight();
  const { data: projects } = useSuspenseQuery(queries.projects());
  const navigate = useNavigate();
  const router = useRouter();

  useEffect(() => {
    const stop = onMainMessage(Channel.projectSwitcher, () => isOpen.set(!isOpen.get()));
    return () => {
      stop();
      isOpen.set(false);
    };
  }, []);

  return (
    <Menu.Root
      open={useStore(isOpen)}
      onOpenChange={isOpen.set}
      onItemHighlighted={(item) => {
        const projectId = item?.dataset["projectId"];
        if (projectId) void router.preloadRoute(projectDestination(projectId));
      }}
    >
      <Menu.Trigger
        render={
          <IconButton icon={<ProjectAvatar project={project} />} label="Switch Project" shortcut={SHORTCUT} />
        }
      />
      <Menu.Popup>
        {byRecentUse(projects).map((candidate) => (
          <Menu.Item
            key={candidate.id}
            icon={<ProjectAvatar project={candidate} />}
            data-project-id={candidate.id}
            onClick={() => void navigate(projectDestination(candidate.id))}
          >
            <span className="min-w-0 flex-1 truncate">{candidate.name}</span>
            {candidate.id === project.id ? <Icon icon={Tick02Icon} size={14} /> : null}
          </Menu.Item>
        ))}
        <Menu.Separator />
        <Menu.Item
          icon={Settings02Icon}
          onClick={() =>
            void navigate({ to: "/settings/projects/$projectId", params: { projectId: project.id } })
          }
        >
          Project Settings
        </Menu.Item>
        <Menu.Item icon={FolderAddIcon} onClick={createProject.run} disabled={createProject.pending}>
          New Project…
        </Menu.Item>
      </Menu.Popup>
    </Menu.Root>
  );
};
