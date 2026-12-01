import { Settings02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { useStore } from "@starlight/store";
import { Command, type CommandGroup, type CommandItem, Icon } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { type LinkOptions, useNavigate, useRouter } from "@tanstack/react-router";
import { isAttentionStatus, NEEDS_YOU } from "#renderer/features/agent/chat-status.ts";
import { findProjects, type FoundProject } from "#renderer/features/agent/find-projects.ts";
import { StatusMark } from "#renderer/features/agent/status-mark.tsx";
import { useHeldChats } from "#renderer/features/agent/use-held-chats.ts";
import type { Creation } from "#renderer/features/creation/use-creations.tsx";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { commandPalette } from "#renderer/features/navigation/command-palette.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { projectDestination } from "#renderer/features/projects/project-memory.ts";
import { useCurrentProject } from "#renderer/features/projects/use-current-project.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useDwell } from "#renderer/lib/use-dwell.ts";
import { creationItem } from "./creation-item.tsx";

export const ProjectPalette = ({ creations }: { readonly creations: ReadonlyArray<Creation> }) => {
  const { queries } = useStarlight();
  const navigate = useNavigate();
  const router = useRouter();
  const current = useCurrentProject();
  const typed = useStore(commandPalette.query);
  const text = typed.trim();
  const projects = useQuery(queries.projects()).data ?? [];
  const chats = useHeldChats(useStore(commandPalette.isOpen));
  const { alerting, others } = findProjects({ projects, chats, currentId: current?.id, query: text });
  const dwell = useDwell((item: CommandItem) => void item.prepare?.());

  const itemOf = ({ project, active }: FoundProject): CommandItem => {
    const link: LinkOptions = active ? chatLink(active.chat) : projectDestination(project.id);
    return {
      key: project.id,
      label: project.name,
      notice: active && <span className="text-subtle">{active.chat.title}</span>,
      emphasized: isAttentionStatus(active?.status),
      leading: <ProjectAvatar project={project} />,
      trailing: active && <StatusMark status={active.status} />,
      selected: project.id === current?.id,
      prepare: () => router.preloadRoute(link),
      run: () => navigate(link),
    };
  };

  const settings: ReadonlyArray<CommandItem> = current
    ? [
        {
          key: "settings",
          label: "Project Settings",
          leading: <Icon icon={Settings02Icon} />,
          run: () => navigate({ to: "/settings/projects/$projectId", params: { projectId: current.id } }),
        },
      ]
    : [];
  const actions = [
    ...settings,
    ...creations
      .filter(({ key }) => key === "project")
      .map((creation) => creationItem(creation, `New ${creation.label}`, "")),
  ];

  const groups: ReadonlyArray<CommandGroup> = [
    { label: NEEDS_YOU, items: alerting.map(itemOf) },
    { label: "Projects", items: others.map(itemOf) },
    { label: "Actions", items: Command.rank(actions, text) },
  ].filter(({ items }) => items.length > 0);

  return (
    <Command.Root
      placeholder="Find a project…"
      query={typed}
      onQueryChange={commandPalette.query.set}
      groups={groups}
      onItemHighlighted={dwell}
    />
  );
};
