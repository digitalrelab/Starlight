import { FolderAddIcon, Settings02Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { Icon, Menu } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { type LinkOptions, useNavigate, useRouter } from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { byRecentUse } from "#renderer/features/projects/project-memory.ts";
import { useCreateProject } from "#renderer/features/projects/use-create-project.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useOtherProjectStatuses } from "./chat-status.ts";
import { StatusMark } from "./status-mark.tsx";

interface ProjectItemsProps {
  readonly project: Project;
  readonly onChoose: (projectId: string) => void;
}

const ProjectItems = ({ project, onChoose }: ProjectItemsProps) => {
  const { queries } = useStarlight();
  const { data: projects } = useSuspenseQuery(queries.projects());
  const statuses = useOtherProjectStatuses(project.id);
  return byRecentUse(projects).map((candidate) => {
    const status = statuses[candidate.id];
    return (
      <Menu.Item
        key={candidate.id}
        icon={<ProjectAvatar project={candidate} />}
        data-project-id={candidate.id}
        onClick={() => onChoose(candidate.id)}
      >
        <span className="min-w-0 flex-1 truncate">{candidate.name}</span>
        <span className="grid size-4 shrink-0 place-items-center">
          {candidate.id === project.id ? <Icon icon={Tick02Icon} size={14} /> : null}
          {status ? <StatusMark status={status} /> : null}
        </span>
      </Menu.Item>
    );
  });
};

interface Props
  extends
    ProjectItemsProps,
    Pick<ComponentProps<typeof Menu.Root>, "open" | "onOpenChange">,
    Pick<ComponentProps<typeof Menu.Popup>, "finalFocus"> {
  readonly linkTo: (projectId: string) => LinkOptions;
  readonly children: ReactNode;
}

export const ProjectMenu = ({ project, linkTo, onChoose, finalFocus, children, ...root }: Props) => {
  const createProject = useCreateProject(onChoose);
  const navigate = useNavigate();
  const router = useRouter();

  return (
    <Menu.Root
      {...root}
      onItemHighlighted={(item) => {
        const projectId = item?.dataset["projectId"];
        if (projectId) void router.preloadRoute(linkTo(projectId));
      }}
    >
      {children}
      <Menu.Popup finalFocus={finalFocus}>
        <ProjectItems project={project} onChoose={onChoose} />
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
