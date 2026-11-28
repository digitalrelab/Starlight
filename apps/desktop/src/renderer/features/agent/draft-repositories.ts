import { type ChatRepository, entryKey, hasOneFolder, type Project } from "@starlight/client";
import { useStore } from "@starlight/store";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { defineStoredFamily, json } from "#renderer/lib/storage.ts";

const isRepository = (value: unknown): value is ChatRepository => {
  if (typeof value !== "object" || value === null) return false;
  const { id, folder } = value as Record<string, unknown>;
  if (typeof id !== "string" || typeof folder !== "object" || folder === null) return false;
  const ref = folder as Record<string, unknown>;
  return typeof ref["source"] === "string" && typeof ref["id"] === "string";
};

const toRepositories = (value: unknown): ReadonlyArray<ChatRepository> | null =>
  Array.isArray(value) ? value.filter(isRepository) : null;

export const draftRepositories = defineStoredFamily<ReadonlyArray<ChatRepository> | null>(
  (chatId) => `chat-draft-repositories.${chatId}`,
  json(toRepositories),
  null,
);

export const useDraftRepositories = (chatId: string, project: Project | null) => {
  const { queries } = useStarlight();
  const chosen = useStore(draftRepositories(chatId));
  const { data: options = [] } = useQuery({
    ...queries.repositoryOptions(project?.id ?? ""),
    enabled: project !== null,
  });
  if (chosen) return chosen;
  const [mount] = project && hasOneFolder(project) ? project.mounts : [];
  return options
    .filter(({ root, trusted }) => trusted && mount && entryKey(root) === entryKey(mount.root))
    .map(({ id, folder }) => ({ id, folder }));
};
