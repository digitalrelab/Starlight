import type { EntryRef } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export const useChanges = (projectId: string, directory: EntryRef) => {
  const { queries, subscriptions } = useStarlight();
  useEffect(() => subscriptions.changes(projectId, directory), [subscriptions, projectId, directory]);
  return useQuery(queries.changes(projectId, directory)).data;
};

export const useChange = (projectId: string, directory: EntryRef, path: string) => {
  const { queries, subscriptions } = useStarlight();
  useEffect(
    () => subscriptions.change(projectId, directory, path),
    [subscriptions, projectId, directory, path],
  );
  return useQuery(queries.change(projectId, directory, path)).data;
};
