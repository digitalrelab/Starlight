import type { EntryRef } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export const useComparison = (projectId: string, directory: EntryRef | null) => {
  const { queries, subscriptions } = useStarlight();
  useEffect(
    () => (directory ? subscriptions.comparison(projectId, directory) : undefined),
    [subscriptions, projectId, directory],
  );
  return useQuery(queries.comparison(projectId, directory)).data;
};
