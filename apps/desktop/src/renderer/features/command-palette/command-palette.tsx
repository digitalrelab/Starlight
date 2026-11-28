import { Message01Icon, Navigation03Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { useStore } from "@starlight/store";
import { Command, type CommandGroup, type CommandItem, Icon, useHasChanged } from "@starlight/ui";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent } from "react";
import { Channel } from "#shared/channels.ts";
import { chatLink } from "#renderer/features/navigation/chat-links.ts";
import { FOLDER, prepareBlueprints } from "#renderer/features/browser/naming/blueprints.ts";
import { byRecentCreation, type Creation, useCreations } from "#renderer/features/creation/use-creations.tsx";
import { byRecentUse, projectDestination } from "#renderer/features/projects/project-memory.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { SETTINGS_SECTIONS } from "#renderer/features/settings/settings-pages.ts";
import { commandPalette } from "#renderer/features/navigation/command-palette.ts";
import { closeOverlays } from "#renderer/features/navigation/launchers.ts";
import { useScope } from "#renderer/features/navigation/use-scope.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";
import { useEntryGroups } from "./entry-groups.tsx";
import { useFavoriteItems } from "./favorite-items.tsx";

const RECENT_CHATS = 5;

const creationItem = (creation: Creation, label: string, name: string): CommandItem => ({
  key: creation.key,
  label,
  detail: creation.detail,
  leading: <Icon icon={creation.icon} />,
  run: () => creation.create(name),
});

const useChatItems = (projects: ReadonlyArray<Project>): ReadonlyArray<CommandItem> => {
  const { queries } = useStarlight();
  const navigate = useNavigate();
  const names = new Map(projects.map(({ id, name }) => [id, name]));
  return useQueries({
    queries: [null, ...names.keys()].map((projectId) => queries.chats(projectId)),
    combine: (results) =>
      results
        .flatMap(({ data }) => data ?? [])
        .toSorted((a, b) => b.updatedAt - a.updatedAt)
        .map((chat) => ({
          key: chat.id,
          label: chat.title,
          detail: (chat.projectId && names.get(chat.projectId)) || "Agent",
          leading: <Icon icon={Message01Icon} />,
          run: () => navigate(chatLink(chat)),
        })),
  });
};

const activate = (item: CommandItem) => {
  commandPalette.isOpen.set(false);
  item.run();
};

interface PaletteProps {
  readonly creations: ReadonlyArray<Creation>;
  readonly autoFocus: boolean;
}

const CreatePalette = ({ creations, autoFocus }: PaletteProps) => {
  const typed = useStore(commandPalette.query);
  const name = typed.trim();
  useEffect(prepareBlueprints, []);
  return (
    <Command.Root
      autoFocus={autoFocus}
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

const SearchPalette = ({ creations, autoFocus }: PaletteProps) => {
  const { queries } = useStarlight();
  const navigate = useNavigate();
  const { projectId } = useScope();
  const typed = useStore(commandPalette.query);
  const text = typed.trim();
  const projects = useQuery(queries.projects()).data ?? [];
  const project = projects.find(({ id }) => id === projectId);
  const allChats = useChatItems(projects);
  const favorites = useFavoriteItems(project, allChats);
  const favoriteKeys = new Set(favorites.items.map(({ key }) => key));
  const chats = allChats.filter(({ key }) => !favoriteKeys.has(key));
  const entries = useEntryGroups(text, projectId);

  const projectItems = byRecentUse(projects).map((candidate): CommandItem => ({
    key: candidate.id,
    label: candidate.name,
    leading: <ProjectAvatar project={candidate} />,
    run: () => navigate(projectDestination(candidate.id)),
  }));

  const pages: ReadonlyArray<CommandItem> = [
    {
      key: "agent",
      label: "Agent",
      leading: <Icon icon={Navigation03Icon} />,
      run: () => navigate({ to: "/agent" }),
    },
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

  const groups: ReadonlyArray<CommandGroup> = [
    { label: "Recent", items: text === "" ? chats.slice(0, RECENT_CHATS) : [] },
    { label: "Favorites", items: Command.rank(favorites.items, text) },
    { label: "Projects", items: Command.rank(projectItems, text) },
    { label: "Chats", items: text === "" ? [] : Command.rank(chats, text) },
    { label: "Pages", items: Command.rank(pages, text) },
    { label: "Actions", items: Command.rank(actions, text) },
    ...entries,
  ].filter(({ items }) => items.length > 0);

  return (
    <Command.Root
      autoFocus={autoFocus}
      placeholder="Search or jump to…"
      query={typed}
      onQueryChange={commandPalette.query.set}
      groups={groups}
      onActivate={activate}
    />
  );
};

const Palette = ({ creations }: Omit<PaletteProps, "autoFocus">) => {
  const mode = useStore(commandPalette.mode);
  const switched = useHasChanged(mode);
  return mode === "create" ? (
    <CreatePalette creations={creations} autoFocus={switched} />
  ) : (
    <SearchPalette creations={creations} autoFocus={switched} />
  );
};

export const CommandPalette = () => {
  const shown = useStore(commandPalette.isOpen);
  const creations = useCreations(shown);
  const createFolder = useEffectEvent(() => {
    const folder = creations.find(({ key }) => key === FOLDER.key);
    if (!folder) return;
    closeOverlays();
    folder.create("");
  });
  useEffect(() => onMainMessage(Channel.newFolder, () => createFolder()), []);
  return (
    <Command.Dialog label="Command palette" open={shown} onOpenChange={commandPalette.isOpen.set}>
      <Palette creations={creations} />
    </Command.Dialog>
  );
};
