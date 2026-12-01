import type { EntryRef } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export const useIsCommitted = (projectId: string, directory: EntryRef | null) => {
  const { queries, subscriptions } = useStarlight();
  useEffect(
    () => (directory ? subscriptions.committed(projectId, directory) : undefined),
    [subscriptions, projectId, directory],
  );
  return useQuery(queries.committed(projectId, directory)).data ?? false;
};
