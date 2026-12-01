import { FolderAddIcon, Settings02Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { Icon, Menu } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { type LinkOptions, useNavigate, useRouter } from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";
import { matchesText } from "#renderer/features/files/matches-text.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { useCreateProject } from "#renderer/features/projects/use-create-project.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useDwell } from "#renderer/lib/use-dwell.ts";
import { otherProjectStatuses } from "./chat-status.ts";
import { findProjects } from "./find-projects.ts";
import { StatusMark } from "./status-mark.tsx";
import { useHeldChats } from "./use-held-chats.ts";

const SEARCH = { placeholder: "Find a project…", empty: "No projects" };
const SETTINGS_LABEL = "Project Settings";
const CREATE_LABEL = "New Project…";

interface ProjectItemsProps {
  readonly project: Project;
  readonly onChoose: (projectId: string) => void;
}

const ProjectItems = ({ project, query, onChoose }: ProjectItemsProps & { readonly query: string }) => {
  const { queries } = useStarlight();
  const { data: projects } = useSuspenseQuery(queries.projects());
  const { latest, held } = useHeldChats(true);
  const statuses = otherProjectStatuses(latest, project.id);
  const { needingYou, others } = findProjects({ projects, chats: held, currentId: project.id, query });
  if (needingYou.length + others.length === 0) return null;

  const itemOf = (candidate: Project) => {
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
  };
  return (
    <>
      <Menu.Scroll>
        {needingYou.map(itemOf)}
        {needingYou.length > 0 && others.length > 0 ? <Menu.Separator /> : null}
        {others.map(itemOf)}
      </Menu.Scroll>
      <Menu.Separator />
    </>
  );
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
  const dwell = useDwell((projectId: string) => void router.preloadRoute(linkTo(projectId)));

  return (
    <Menu.Root
      {...root}
      search={SEARCH}
      highlightsFirst
      onItemHighlighted={(item) => dwell(item?.dataset["projectId"])}
    >
      {children}
      <Menu.Popup finalFocus={finalFocus} className="max-h-[min(28rem,var(--available-height))] w-64">
        {(query) => (
          <>
            <ProjectItems project={project} query={query} onChoose={onChoose} />
            {matchesText(SETTINGS_LABEL, query) ? (
              <Menu.Item
                icon={Settings02Icon}
                onClick={() =>
                  void navigate({ to: "/settings/projects/$projectId", params: { projectId: project.id } })
                }
              >
                <span className="shrink-0">{SETTINGS_LABEL}</span>
                <span className="ml-auto truncate pl-4 text-subtlest">{project.name}</span>
              </Menu.Item>
            ) : null}
            {matchesText(CREATE_LABEL, query) ? (
              <Menu.Item icon={FolderAddIcon} onClick={createProject.run} disabled={createProject.pending}>
                {CREATE_LABEL}
              </Menu.Item>
            ) : null}
          </>
        )}
      </Menu.Popup>
    </Menu.Root>
  );
};
