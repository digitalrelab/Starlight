import type { EntryRef } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useMatch, useParams } from "@tanstack/react-router";
import { toDirectory } from "#renderer/features/browser/directory-search.ts";
import { lastDirectory } from "#renderer/features/projects/project-memory.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useStore } from "#renderer/lib/store.ts";

export const useScope = () => {
  const { queries } = useStarlight();
  const { projectId, chatId } = useParams({ strict: false });
  const onAgent = useMatch({ from: "/_app/agent", shouldThrow: false, select: () => true }) === true;
  const { data: chatProjectId } = useQuery({
    ...queries.chat(chatId ?? ""),
    enabled: chatId !== undefined,
    select: ({ chat }) => chat.projectId,
  });
  return { agent: onAgent || chatProjectId === null, projectId: projectId ?? chatProjectId ?? null };
};

export const useScopeDirectory = (projectId: string): EntryRef | null => {
  const viewing = useMatch({
    from: "/_app/p/$projectId/",
    shouldThrow: false,
    select: ({ params, loaderDeps }) => (params.projectId === projectId ? loaderDeps.directory : undefined),
  });
  const remembered = useStore(lastDirectory(projectId));
  return viewing === undefined ? toDirectory(remembered) : viewing;
};
