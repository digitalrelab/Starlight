import type { EntryRef } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export const useChanges = (projectId: string, directory: EntryRef) => {
  const { queries, subscriptions } = useStarlight();
  useEffect(
    () => subscriptions.repositoryChanges(projectId, directory),
    [subscriptions, projectId, directory],
  );
  return useQuery(queries.repositoryChanges(projectId, directory)).data;
};

export const useChangeDetails = (projectId: string, directory: EntryRef, path: string) => {
  const { queries, subscriptions } = useStarlight();
  useEffect(
    () => subscriptions.changeDetails(projectId, directory, path),
    [subscriptions, projectId, directory, path],
  );
  return useQuery(queries.changeDetails(projectId, directory, path)).data;
};
