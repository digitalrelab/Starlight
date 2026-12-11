import { GearIcon, Icon, NavigationIcon, SearchIcon } from "@starlight/icons";
import { useStore } from "@starlight/store";
import { Command, type CommandGroup, type CommandItem } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useRef } from "react";
import { Channel } from "#shared/channels.ts";
import { COMMAND_PALETTE, CREATE_PALETTE, PROJECT_SWITCHER } from "#shared/menu-commands.ts";
import { useHeldChats } from "#renderer/features/agent/use-held-chats.ts";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { FOLDER } from "#renderer/features/browser/naming/blueprints.ts";
import { byRecentCreation, type Creation, useCreations } from "#renderer/features/creation/use-creations.tsx";
import {
  PROJECT_SETTINGS_LABEL,
  projectSettingsLink,
} from "#renderer/features/navigation/project-settings-link.ts";
import { SETTINGS_SECTIONS } from "#renderer/features/settings/settings-pages.ts";
import { ALL_SCOPE, commandPalette, scopedProjectOf } from "#renderer/features/navigation/command-palette.ts";
import { closeOverlays } from "#renderer/features/navigation/launchers.ts";
import {
  useCurrentOrLatestProject,
  useCurrentProject,
} from "#renderer/features/projects/use-current-project.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";
import { useChatItems } from "./chat-items.tsx";
import { creationAction, creationItem } from "./creation-item.tsx";
import { useEntryGroups } from "./entry-groups.tsx";
import { useFavoriteItems } from "./favorite-items.tsx";
import { useProjectItems } from "./project-items.tsx";
import { ScopeMenu, scopeShortcut } from "./scope-menu.tsx";
import { useCollapsed } from "./use-collapsed.tsx";

const OTHER_PROJECT_ROWS = 5;

const without = (items: ReadonlyArray<CommandItem>, excluded: ReadonlyArray<CommandItem>) => {
  const keys = new Set(excluded.map(({ key }) => key));
  return items.filter(({ key }) => !keys.has(key));
};

const CreatePalette = ({ creations }: { readonly creations: ReadonlyArray<Creation> }) => {
  const typed = useStore(commandPalette.query);
  const name = typed.trim();
  const prepare = useEffectEvent(() => {
    for (const creation of creations) creation.prepare?.();
  });
  useEffect(() => prepare(), []);
  return (
    <Command.Root
      placeholder="Type a name, then choose what to create"
      query={typed}
      onQueryChange={commandPalette.query.set}
      groups={[
        {
          label: "New",
          items: byRecentCreation(creations).map((creation) => creationItem(creation, name)),
        },
      ]}
    />
  );
};

interface SearchPaletteProps {
  readonly creations: ReadonlyArray<Creation>;
  readonly projectsFirst: boolean;
}

const SearchPalette = ({ creations, projectsFirst }: SearchPaletteProps) => {
  const { queries } = useStarlight();
  const navigate = useNavigate();
  const project = useCurrentProject();
  const agentProject = useCurrentOrLatestProject();
  const typed = useStore(commandPalette.query);
  const text = typed.trim();
  const projects = useQuery(queries.projects()).data ?? [];
  const scoped = scopedProjectOf(useStore(commandPalette.scope), project, projects);
  const inputRef = useRef<HTMLInputElement>(null);
  const heldChats = useHeldChats(useStore(commandPalette.isOpen));
  const chats = useChatItems(projects, heldChats, scoped?.id ?? null);
  const favorites = useFavoriteItems(scoped ?? project ?? undefined, chats.items);
  const { alerting, others } = useProjectItems({ projects, chats: heldChats, query: text });
  const isBlank = text === "";
  const browsesProjects = projectsFirst && isBlank;
  const collapsedProjects = useCollapsed("projects", others, OTHER_PROJECT_ROWS);
  const otherProjects = isBlank && !projectsFirst ? collapsedProjects : others;
  const entries = useEntryGroups(text, { preferred: scoped?.id ?? project?.id ?? null, within: scoped });

  const pages: ReadonlyArray<CommandItem> = [
    ...(agentProject
      ? [
          {
            key: "agent",
            label: "Agent",
            leading: <Icon icon={NavigationIcon} />,
            run: () => navigate(newChatLink(agentProject.id)),
          },
        ]
      : []),
    ...(project
      ? [
          {
            key: "project-settings",
            label: PROJECT_SETTINGS_LABEL,
            detail: project.name,
            leading: <Icon icon={GearIcon} />,
            run: () => navigate(projectSettingsLink(project.id)),
          },
        ]
      : []),
    ...SETTINGS_SECTIONS.flatMap(({ pages }) =>
      pages.map(({ label, icon, link }) => ({
        key: link.to,
        label,
        detail: "Settings",
        leading: <Icon icon={icon} />,
        run: () => navigate(link),
      })),
    ),
  ];

  const actions = [...favorites.actions, ...creations.map(creationAction)];

  const overview = isBlank ? chats.overview : [];
  const overviewItems = overview.flatMap(({ items }) => items);

  const projectGroup = { label: "Projects", items: [...alerting, ...otherProjects] };
  const favoriteGroup = {
    label: "Favorites",
    items: Command.rank(without(favorites.items, overviewItems), text),
  };
  const chatGroup = {
    label: "Chats",
    items: isBlank ? [] : Command.rank(without(chats.items, favorites.items), text),
  };
  const nothingInScope =
    scoped !== null &&
    entries.status === "answered" &&
    [favoriteGroup, chatGroup, ...entries.groups].every(({ items }) => items.length === 0);
  const widenGroup = {
    label: "",
    items: nothingInScope
      ? [
          {
            key: "search-all-projects",
            label: `Search all projects for “${text}”`,
            dimmed: true,
            leading: <Icon icon={SearchIcon} />,
            staysOpen: true,
            run: () => commandPalette.scope.set(ALL_SCOPE),
          },
        ]
      : [],
  };

  const groups: ReadonlyArray<CommandGroup> = [
    ...(browsesProjects ? [projectGroup] : []),
    ...overview,
    favoriteGroup,
    ...(browsesProjects ? [] : [projectGroup]),
    chatGroup,
    { label: "Pages", items: Command.rank(pages, text) },
    { label: "Actions", items: Command.rank(actions, text) },
    ...entries.groups,
    widenGroup,
  ].filter(({ items }) => items.length > 0);

  return (
    <Command.Root
      placeholder="Search or jump to…"
      query={typed}
      onQueryChange={commandPalette.query.set}
      groups={groups}
      pending={entries.status === "pending"}
      inputRef={inputRef}
      inputShortcut={scopeShortcut(project)}
      footer={<ScopeMenu projects={projects} current={project} scoped={scoped} inputRef={inputRef} />}
    />
  );
};

const LABELS = {
  search: COMMAND_PALETTE.label,
  projects: PROJECT_SWITCHER.label,
  create: CREATE_PALETTE.label,
};

export const CommandPalette = () => {
  const shown = useStore(commandPalette.isOpen);
  const mode = useStore(commandPalette.mode);
  const creations = useCreations(shown);
  const createFolder = useEffectEvent(() => {
    const folder = creations.find(({ key }) => key === FOLDER.key);
    if (!folder) return;
    closeOverlays();
    folder.create("");
  });
  useEffect(() => onMainMessage(Channel.newFolder, () => createFolder()), []);
  return (
    <Command.Dialog label={LABELS[mode]} view={mode} open={shown} onOpenChange={commandPalette.isOpen.set}>
      {mode === "create" ? (
        <CreatePalette creations={creations} />
      ) : (
        <SearchPalette creations={creations} projectsFirst={mode === "projects"} />
      )}
    </Command.Dialog>
  );
};
