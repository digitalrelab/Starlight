import { ArrowDown01Icon, Navigation03Icon } from "@hugeicons-pro/core-stroke-rounded";
import { useStore } from "@starlight/store";
import { Command, type CommandGroup, type CommandItem, Icon } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent } from "react";
import { Channel } from "#shared/channels.ts";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { FOLDER } from "#renderer/features/browser/naming/blueprints.ts";
import { byRecentCreation, type Creation, useCreations } from "#renderer/features/creation/use-creations.tsx";
import { byRecentUse, projectDestination } from "#renderer/features/projects/project-memory.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { SETTINGS_SECTIONS } from "#renderer/features/settings/settings-pages.ts";
import { commandPalette } from "#renderer/features/navigation/command-palette.ts";
import { closeOverlays } from "#renderer/features/navigation/launchers.ts";
import {
  useCurrentOrLatestProject,
  useCurrentProject,
} from "#renderer/features/projects/use-current-project.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";
import { useChatItems } from "./chat-items.tsx";
import { useEntryGroups } from "./entry-groups.tsx";
import { useFavoriteItems } from "./favorite-items.tsx";

const CHAT_ROWS = 5;
const MIN_RECENT = 2;
const SHOW_MORE = "show-more";

const creationItem = (creation: Creation, label: string, name: string): CommandItem => ({
  key: creation.key,
  label,
  detail: creation.detail,
  leading: <Icon icon={creation.icon} />,
  run: () => creation.create(name),
});

const showMoreItem = (count: number): CommandItem => ({
  key: SHOW_MORE,
  label: `Show ${count} more`,
  leading: <Icon icon={ArrowDown01Icon} />,
  run: () => commandPalette.expanded.set(true),
});

const without = (items: ReadonlyArray<CommandItem>, excluded: ReadonlyArray<CommandItem>) => {
  const keys = new Set(excluded.map(({ key }) => key));
  return items.filter(({ key }) => !keys.has(key));
};

const activate = (item: CommandItem) => {
  if (item.key !== SHOW_MORE) commandPalette.isOpen.set(false);
  item.run();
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
          items: byRecentCreation(creations).map((creation) => creationItem(creation, creation.label, name)),
        },
      ]}
      onActivate={activate}
    />
  );
};

const SearchPalette = ({ creations }: { readonly creations: ReadonlyArray<Creation> }) => {
  const { queries } = useStarlight();
  const navigate = useNavigate();
  const project = useCurrentProject();
  const agentProject = useCurrentOrLatestProject();
  const typed = useStore(commandPalette.query);
  const text = typed.trim();
  const projects = useQuery(queries.projects()).data ?? [];
  const chats = useChatItems(projects);
  const favorites = useFavoriteItems(project ?? undefined, chats.all);
  const expanded = useStore(commandPalette.expanded);
  const entries = useEntryGroups(text, project?.id ?? null);

  const projectItems = byRecentUse(projects).map((candidate): CommandItem => ({
    key: candidate.id,
    label: candidate.name,
    leading: <ProjectAvatar project={candidate} />,
    run: () => navigate(projectDestination(candidate.id)),
  }));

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

  const actions = [
    ...favorites.actions,
    ...creations.map((creation) => creationItem(creation, `New ${creation.label}`, "")),
  ];

  const needsYou = text === "" ? chats.needsYou : [];
  const shownNeedsYou = expanded ? needsYou : needsYou.slice(0, CHAT_ROWS);
  const hiddenCount = needsYou.length - shownNeedsYou.length;
  const recent = text === "" ? without(chats.recent, favorites.items) : [];
  const recentCount = Math.max(MIN_RECENT, CHAT_ROWS - needsYou.length);

  const groups: ReadonlyArray<CommandGroup> = [
    {
      label: "Needs You",
      items: hiddenCount > 0 ? [...shownNeedsYou, showMoreItem(hiddenCount)] : shownNeedsYou,
    },
    { label: "Recent", items: recent.slice(0, recentCount) },
    { label: "Favorites", items: Command.rank(without(favorites.items, shownNeedsYou), text) },
    { label: "Projects", items: Command.rank(projectItems, text) },
    { label: "Chats", items: text === "" ? [] : Command.rank(without(chats.all, favorites.items), text) },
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
      onActivate={activate}
    />
  );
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
    <Command.Dialog label="Command palette" view={mode} open={shown} onOpenChange={commandPalette.isOpen.set}>
      {mode === "create" ? <CreatePalette creations={creations} /> : <SearchPalette creations={creations} />}
    </Command.Dialog>
  );
};
