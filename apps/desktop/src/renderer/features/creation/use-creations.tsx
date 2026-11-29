import { FolderAddIcon, MessageAdd01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { IconProps } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { chatDraft } from "#renderer/features/agent/chat-drafts.ts";
import { newChatLink } from "#renderer/features/navigation/chat-links.ts";
import { folderNameOf } from "#renderer/features/navigation/folder-names.ts";
import { directoryLink } from "#renderer/features/navigation/entry-links.ts";
import { BLUEPRINTS } from "#renderer/features/browser/naming/blueprints.ts";
import { useNewEntry } from "#renderer/features/browser/naming/new-entry.tsx";
import { useNewFileDirectory } from "#renderer/features/projects/project-memory.ts";
import { useLatestProject } from "#renderer/features/projects/project-memory.ts";
import { useCreateProject } from "#renderer/features/projects/use-create-project.ts";
import { useCurrentProject } from "#renderer/features/projects/use-current-project.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { defineRecents } from "#renderer/lib/recents.ts";

export interface Creation {
  readonly key: string;
  readonly label: string;
  readonly icon: IconProps["icon"];
  readonly detail?: string | undefined;
  readonly create: (name: string) => void;
}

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
  const project = useCurrentProject();
  const { data: projects = [] } = useQuery(queries.projects());
  const latest = useLatestProject(projects);
  const directory = useNewFileDirectory(project);
  const { data: folder } = useQuery({
    ...queries.entries(project?.id ?? "", directory),
    enabled: shown && project !== null && directory !== null,
    select: ({ trail }) => trail.at(-1),
  });
  const createProject = useCreateProject();
  const newEntry = useNewEntry();

  const entryCreations: ReadonlyArray<Creation> =
    project && directory
      ? BLUEPRINTS.map((blueprint) => ({
          key: blueprint.key,
          label: blueprint.label,
          icon: blueprint.icon,
          detail: folder && folderNameOf(project, folder),
          create: (name) =>
            void navigate(directoryLink(project.id, directory)).then(() =>
              newEntry({ projectId: project.id, directory, blueprint, typed: name }),
            ),
        }))
      : [];

  const chatCreations: ReadonlyArray<Creation> = latest
    ? [
        {
          key: "chat",
          label: "Chat",
          icon: MessageAdd01Icon,
          detail: latest.name,
          create: (name) => {
            const draft = name === "" ? undefined : crypto.randomUUID();
            if (draft) chatDraft(draft).set(name);
            void navigate(newChatLink(draft));
          },
        },
      ]
    : [];

  const creations: ReadonlyArray<Creation> = [
    ...entryCreations,
    ...chatCreations,
    { key: "project", label: "Project…", icon: FolderAddIcon, create: createProject.run },
  ];
  return creations.map(tracked);
};
