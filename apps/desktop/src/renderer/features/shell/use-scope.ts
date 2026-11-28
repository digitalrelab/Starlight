import type { EntryRef } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useMatch, useMatchRoute, useParams } from "@tanstack/react-router";
import { toDirectory } from "#renderer/features/browser/directory-search.ts";
import { lastDirectory } from "#renderer/features/projects/project-memory.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { defineStore, useStore } from "#renderer/lib/store.ts";

export interface Scope {
  readonly agent: boolean;
  readonly projectId: string | null;
  readonly directory: EntryRef | null;
}

const outsideProject = defineStore<EntryRef | null>(null);

export const useScope = (): Scope => {
  const { queries } = useStarlight();
  const params = useParams({ strict: false });
  const onAgent = useMatchRoute()({ to: "/agent" }) !== false;
  const { data: chatProjectId } = useQuery({
    ...queries.chat(params.chatId ?? ""),
    enabled: params.chatId !== undefined,
    select: ({ chat }) => chat.projectId,
  });
  const browsing = useMatch({ from: "/_app/p/$projectId/", shouldThrow: false });
  const projectId = params.projectId ?? chatProjectId ?? null;
  const remembered = useStore(projectId === null ? outsideProject : lastDirectory(projectId));

  return {
    agent: onAgent || chatProjectId === null,
    projectId,
    directory: browsing ? toDirectory(browsing.search) : remembered,
  };
};
