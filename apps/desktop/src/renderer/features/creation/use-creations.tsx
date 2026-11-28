import { FolderAddIcon, MessageAdd01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { IconProps } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { chatDraft } from "#renderer/features/agent/chat-drafts.ts";
import { newChatLink } from "#renderer/features/agent/chat-links.ts";
import { composeLink, directoryLink } from "#renderer/features/browser/directory-search.ts";
import { BLUEPRINTS } from "#renderer/features/browser/naming/blueprints.ts";
import { useNewEntry } from "#renderer/features/browser/naming/new-entry.tsx";
import { useLastDirectory } from "#renderer/features/projects/project-memory.ts";
import { useCreateProject } from "#renderer/features/projects/use-create-project.ts";
import { useScope } from "#renderer/features/shell/use-scope.ts";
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

export const useCreations = (): ReadonlyArray<Creation> => {
  const { queries } = useStarlight();
  const navigate = useNavigate();
  const { projectId } = useScope();
  const { data: project } = useQuery({
    ...queries.projects(),
    select: (projects) => projects.find(({ id }) => id === projectId),
  });
  const directory = useLastDirectory(projectId) ?? project?.mounts[0]?.root ?? null;
  const { data: directoryName } = useQuery({
    ...queries.entries(project?.id ?? "", directory),
    enabled: project !== undefined && directory !== null,
    select: ({ trail }) => trail.at(-1)?.name,
  });
  const createProject = useCreateProject();
  const newEntry = useNewEntry();

  const entryCreations: ReadonlyArray<Creation> =
    project && directory
      ? BLUEPRINTS.map((blueprint) => ({
          key: blueprint.key,
          label: blueprint.label,
          icon: blueprint.icon,
          detail: directoryName,
          create: (name) =>
            void navigate(directoryLink(project.id, directory)).then(() =>
              newEntry({
                projectId: project.id,
                directory,
                blueprint,
                typed: name,
                onCompose: (folder, file) => void navigate(composeLink(project.id, folder, file)),
              }),
            ),
        }))
      : [];

  const creations: ReadonlyArray<Creation> = [
    ...entryCreations,
    {
      key: "chat",
      label: "Chat",
      icon: MessageAdd01Icon,
      detail: project?.name ?? "Agent",
      create: (name) => {
        const draft = name === "" ? undefined : crypto.randomUUID();
        if (draft) chatDraft(draft).set(name);
        void navigate(newChatLink(project?.id ?? null, draft));
      },
    },
    { key: "project", label: "Project…", icon: FolderAddIcon, create: createProject.run },
  ];
  return creations.map(tracked);
};
