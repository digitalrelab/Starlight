import { FolderAddIcon, MessageAdd01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { IconProps } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useOpenNewChat } from "#renderer/features/agent/use-open-new-chat.ts";
import { folderNameOf } from "#renderer/features/navigation/folder-names.ts";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { directoryLink } from "#renderer/features/navigation/entry-links.ts";
import { BLUEPRINTS } from "#renderer/features/browser/naming/blueprints.ts";
import { useNewEntry } from "#renderer/features/browser/naming/new-entry.tsx";
import { useNewFileDirectory } from "#renderer/features/projects/project-memory.ts";
import { useCreateProject } from "#renderer/features/projects/use-create-project.ts";
import {
  useCurrentOrLatestProject,
  useCurrentProject,
} from "#renderer/features/projects/use-current-project.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { defineRecents } from "#renderer/lib/recents.ts";

export interface Creation {
  readonly key: string;
  readonly label: string;
  readonly icon: IconProps["icon"];
  readonly detail?: string | undefined;
  readonly prepare?: (() => unknown) | undefined;
  readonly create: (name: string) => void;
}

export const PROJECT_CREATION = "project";

const recentCreations = defineRecents("recent-creations");

export const byRecentCreation = (creations: ReadonlyArray<Creation>) =>
  recentCreations.sort(creations, ({ key }) => key);

const tracked = (creation: Creation): Creation => ({
  ...creation,
  create: (name) => {
    recentCreations.touch(creation.key);
    creation.create(name);
  },
});

export const useCreations = (shown: boolean): ReadonlyArray<Creation> => {
  const { queries } = useStarlight();
  const navigate = useNavigate();
  const router = useRouter();
  const project = useCurrentProject();
  const chatProject = useCurrentOrLatestProject();
  const directory = useNewFileDirectory(project);
  const { data: folder } = useQuery({
    ...queries.entries(project?.id ?? "", directory),
    enabled: shown && project !== null && directory !== null,
    select: ({ trail }) => trail.at(-1),
  });
  const createProject = useCreateProject();
  const newEntry = useNewEntry();
  const openNewChat = useOpenNewChat();

  const entryCreations: ReadonlyArray<Creation> =
    project && directory
      ? BLUEPRINTS.map((blueprint) => ({
          key: blueprint.key,
          label: blueprint.label,
          icon: blueprint.icon,
          detail: folder && folderNameOf(project, folder),
          prepare: blueprint.prepare,
          create: (name) =>
            void newEntry({
              projectId: project.id,
              directory,
              blueprint,
              typed: name,
              showFolder: () => navigate(directoryLink(project.id, directory)),
            }),
        }))
      : [];

  const chatCreations: ReadonlyArray<Creation> = chatProject
    ? [
        {
          key: "chat",
          label: "Chat",
          icon: MessageAdd01Icon,
          detail: chatProject.name,
          prepare: () => router.preloadRoute(newChatLink(chatProject.id)),
          create: (name) => openNewChat(chatProject.id, name),
        },
      ]
    : [];

  const creations: ReadonlyArray<Creation> = [
    ...entryCreations,
    ...chatCreations,
    { key: PROJECT_CREATION, label: "Project…", icon: FolderAddIcon, create: createProject.run },
  ];
  return creations.map(tracked);
};
