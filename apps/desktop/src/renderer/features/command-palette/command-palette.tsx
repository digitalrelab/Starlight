import { Navigation03Icon } from "@hugeicons-pro/core-stroke-rounded";
import { useStore } from "@starlight/store";
import { Command, type CommandGroup, type CommandItem, Icon } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent } from "react";
import { Channel } from "#shared/channels.ts";
import { useHeldChats } from "#renderer/features/agent/use-held-chats.ts";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { FOLDER } from "#renderer/features/browser/naming/blueprints.ts";
import { byRecentCreation, type Creation, useCreations } from "#renderer/features/creation/use-creations.tsx";
import { SETTINGS_SECTIONS } from "#renderer/features/settings/settings-pages.ts";
import { commandPalette } from "#renderer/features/navigation/command-palette.ts";
import { closeOverlays } from "#renderer/features/navigation/launchers.ts";
import {
  useCurrentOrLatestProject,
  useCurrentProject,
  useOpenProject,
} from "#renderer/features/projects/use-current-project.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";
import { useChatItems } from "./chat-items.tsx";
import { creationAction, creationItem } from "./creation-item.tsx";
import { useEntryGroups } from "./entry-groups.tsx";
import { useFavoriteItems } from "./favorite-items.tsx";
import { useProjectItems } from "./project-items.tsx";
import { ProjectPalette } from "./project-palette.tsx";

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

const SearchPalette = ({ creations }: { readonly creations: ReadonlyArray<Creation> }) => {
  const { queries } = useStarlight();
  const navigate = useNavigate();
  const project = useCurrentProject();
  const openProject = useOpenProject();
  const agentProject = useCurrentOrLatestProject();
  const typed = useStore(commandPalette.query);
  const text = typed.trim();
  const projects = useQuery(queries.projects()).data ?? [];
  const heldChats = useHeldChats(useStore(commandPalette.isOpen));
  const chats = useChatItems(projects, heldChats);
  const favorites = useFavoriteItems(project ?? undefined, chats.items);
  const { alerting, others } = useProjectItems({
    projects,
    chats: heldChats,
    currentId: openProject?.id,
    query: text,
  });
  const otherProjects = text === "" ? others.slice(0, OTHER_PROJECT_ROWS) : others;
  const entries = useEntryGroups(text, project?.id ?? null);

  const pages: ReadonlyArray<CommandItem> = [
    ...(agentProject
      ? [
          {
            key: "agent",
            label: "Agent",
            leading: <Icon icon={Navigation03Icon} />,
            run: () => navigate(newChatLink(agentProject.id)),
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

  const overview = text === "" ? chats.overview : [];
  const overviewItems = overview.flatMap(({ items }) => items);

  const groups: ReadonlyArray<CommandGroup> = [
    ...overview,
    { label: "Favorites", items: Command.rank(without(favorites.items, overviewItems), text) },
    { label: "Projects", items: [...alerting, ...otherProjects] },
    { label: "Chats", items: text === "" ? [] : Command.rank(without(chats.items, favorites.items), text) },
    { label: "Pages", items: Command.rank(pages, text) },
    { label: "Actions", items: Command.rank(actions, text) },
    ...entries,
  ].filter(({ items }) => items.length > 0);

  return (
    <Command.Root
      placeholder="Search or jump to…"
      query={typed}
      onQueryChange={commandPalette.query.set}
      groups={groups}
    />
  );
};

const PALETTES = {
  search: { label: "Command palette", Palette: SearchPalette },
  create: { label: "New", Palette: CreatePalette },
  projects: { label: "Switch project", Palette: ProjectPalette },
};

export const CommandPalette = () => {
  const shown = useStore(commandPalette.isOpen);
  const mode = useStore(commandPalette.mode);
  const { label, Palette } = PALETTES[mode];
  const creations = useCreations(shown);
  const createFolder = useEffectEvent(() => {
    const folder = creations.find(({ key }) => key === FOLDER.key);
    if (!folder) return;
    closeOverlays();
    folder.create("");
  });
  useEffect(() => onMainMessage(Channel.newFolder, () => createFolder()), []);
  return (
    <Command.Dialog label={label} view={mode} open={shown} onOpenChange={commandPalette.isOpen.set}>
      <Palette creations={creations} />
    </Command.Dialog>
  );
};
