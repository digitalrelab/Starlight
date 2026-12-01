import type { EntryRef, Repository } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

const useRepositoryQuery = (projectId: string, directory: EntryRef | null) => {
  const { queries, subscriptions } = useStarlight();
  useEffect(
    () => (directory ? subscriptions.repository(projectId, directory) : undefined),
    [subscriptions, projectId, directory],
  );
  return queries.repository(projectId, directory);
};

const isCommitted = (repository: Repository | null) =>
  repository?.status._tag === "Checked" && repository.status.total === 0;

export const useRepository = (projectId: string, directory: EntryRef) =>
  useQuery(useRepositoryQuery(projectId, directory)).data;

export const useIsCommitted = (projectId: string, directory: EntryRef | null) =>
  useQuery({ ...useRepositoryQuery(projectId, directory), select: isCommitted }).data ?? false;
