import { Message01Icon, Navigation03Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Project } from "@starlight/client";
import { Command, type CommandGroup, type CommandItem, Icon } from "@starlight/ui";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent } from "react";
import { Channel } from "#shared/channels.ts";
import { COMMAND_PALETTE_KEY, CREATE_PALETTE_KEY } from "#shared/command-palette.ts";
import { chatLink } from "#renderer/features/agent/chat-links.ts";
import { FOLDER, prepareBlueprints } from "#renderer/features/browser/naming/blueprints.ts";
import { byRecentCreation, type Creation, useCreations } from "#renderer/features/creation/use-creations.tsx";
import { byRecentUse, projectDestination } from "#renderer/features/projects/project-memory.ts";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { SETTINGS_SECTIONS } from "#renderer/features/settings/settings-pages.ts";
import { defineLauncher } from "#renderer/features/shell/launchers.ts";
import { useScope } from "#renderer/features/shell/use-scope.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";
import { defineStore, useStore } from "#renderer/lib/store.ts";
import { useEntryGroups } from "./entry-groups.tsx";
import { useFavoriteItems } from "./favorite-items.tsx";

export const COMMAND_PALETTE_SHORTCUT = ["Meta", COMMAND_PALETTE_KEY];
export const CREATE_PALETTE_SHORTCUT = ["Meta", CREATE_PALETTE_KEY];

const RECENT_CHATS = 5;

type Mode = "search" | "create";

const isOpen = defineLauncher("command-palette");
const mode = defineStore<Mode>("search");
const query = defineStore("");

const open = (next: Mode, text: string) => {
  if (next === "create") prepareBlueprints();
  mode.set(next);
  query.set(text);
  isOpen.set(true);
};

export const openCommandPalette = (text = "") => open("search", text);

export const openCreatePalette = () => open("create", "");

const toggle = (next: Mode) => (isOpen.get() && mode.get() === next ? isOpen.set(false) : open(next, ""));

onMainMessage(Channel.commandPalette, () => toggle("search"));
onMainMessage(Channel.createPalette, () => toggle("create"));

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
  isOpen.set(false);
  item.run();
};

const CreatePalette = ({ creations }: { readonly creations: ReadonlyArray<Creation> }) => {
  const typed = useStore(query);
  const name = typed.trim();
  return (
    <Command.Root
      placeholder="Type a name, then choose what to create"
      query={typed}
      onQueryChange={query.set}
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
  const { projectId } = useScope();
  const typed = useStore(query);
  const text = typed.trim();
  const projects = useQuery(queries.projects()).data ?? [];
  const allChats = useChatItems(projects);
  const favorites = useFavoriteItems(projectId, allChats);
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
      placeholder="Search or jump to…"
      query={typed}
      onQueryChange={query.set}
      groups={groups}
      onActivate={activate}
    />
  );
};

export const CommandPalette = () => {
  const shown = useStore(isOpen);
  const creations = useCreations(shown);
  const createFolder = useEffectEvent(() => {
    const folder = creations.find(({ key }) => key === FOLDER.key);
    if (!folder) return;
    isOpen.set(false);
    folder.create("");
  });
  useEffect(() => onMainMessage(Channel.newFolder, () => createFolder()), []);
  return (
    <Command.Dialog label="Command palette" open={shown} onOpenChange={isOpen.set}>
      {useStore(mode) === "create" ? (
        <CreatePalette creations={creations} />
      ) : (
        <SearchPalette creations={creations} />
      )}
    </Command.Dialog>
  );
};
