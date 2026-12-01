import { FolderAddIcon, Settings02Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { useStore } from "@starlight/store";
import { cn, Icon, Menu, pickerTrigger, useDwell } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { useCreateProject } from "#renderer/features/projects/use-create-project.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { matchesText } from "#renderer/lib/matches-text.ts";
import { type ChatDraft, isDraftElsewhere, moveDraftChat } from "./chat-drafts.ts";
import { findProjects, type FoundProject } from "./find-projects.ts";
import { StatusMark } from "./status-mark.tsx";
import { useHeldChats } from "./use-held-chats.ts";

const SEARCH = { placeholder: "Find a project…", empty: "No projects" };
const SETTINGS_LABEL = "Project Settings";
const CREATE_LABEL = "New Project…";

interface ProjectItemsProps {
  readonly project: Project;
  readonly query: string;
  readonly onChoose: (projectId: string) => void;
}

const ProjectItems = ({ project, query, onChoose }: ProjectItemsProps) => {
  const { queries } = useStarlight();
  const { data: projects } = useSuspenseQuery(queries.projects());
  const chats = useHeldChats();
  const { alerting, others } = findProjects({ projects, chats, currentId: project.id, query });
  if (alerting.length + others.length === 0) return null;

  const itemOf = ({ project: candidate, activity }: FoundProject) => (
    <Menu.Item
      key={candidate.id}
      icon={<ProjectAvatar project={candidate} />}
      data-project-id={candidate.id}
      onClick={() => onChoose(candidate.id)}
    >
      <span className="min-w-0 flex-1 truncate">{candidate.name}</span>
      <span className="grid size-4 shrink-0 place-items-center">
        {candidate.id === project.id ? <Icon icon={Tick02Icon} size={14} /> : null}
        {activity ? <StatusMark status={activity.status} /> : null}
      </span>
    </Menu.Item>
  );
  return (
    <>
      <Menu.Scroll>
        {alerting.map(itemOf)}
        {alerting.length > 0 && others.length > 0 ? <Menu.Separator /> : null}
        {others.map(itemOf)}
      </Menu.Scroll>
      <Menu.Separator />
    </>
  );
};

interface Props {
  readonly project: Project;
  readonly draft: ChatDraft;
}

export const ProjectPicker = ({ project, draft }: Props) => {
  const navigate = useNavigate();
  const router = useRouter();
  const sending = useStore(draft.sending);
  const dwell = useDwell((projectId: string) => void router.preloadRoute(newChatLink(projectId)));

  const move = (projectId: string) => {
    if (projectId === project.id || draft.sending.get()) return;
    moveDraftChat(draft.id, projectId);
    void navigate({ ...newChatLink(projectId, draft.id), replace: true });
  };
  const createProject = useCreateProject(move);

  return (
    <Menu.Root search={SEARCH} onItemHighlighted={(item) => dwell(item?.dataset["projectId"])}>
      <Menu.Trigger disabled={sending} className={cn(pickerTrigger, "max-w-full text-base")}>
        <ProjectAvatar project={project} />
        <span className="truncate">{project.name}</span>
      </Menu.Trigger>
      <Menu.Popup
        finalFocus={() => (isDraftElsewhere(draft.id, project.id) ? false : null)}
        className="max-h-[min(28rem,var(--available-height))] w-64"
      >
        {(query) => (
          <>
            <ProjectItems project={project} query={query} onChoose={move} />
            {matchesText(SETTINGS_LABEL, query) ? (
              <Menu.Item
                icon={Settings02Icon}
                onClick={() =>
                  void navigate({ to: "/settings/projects/$projectId", params: { projectId: project.id } })
                }
              >
                {SETTINGS_LABEL}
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
