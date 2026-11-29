import type { EntryRef } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export const useRepository = (projectId: string, directory: EntryRef) => {
  const { queries, subscriptions } = useStarlight();
  useEffect(() => subscriptions.repository(projectId, directory), [subscriptions, projectId, directory]);
  return useQuery(queries.repository(projectId, directory)).data;
};
