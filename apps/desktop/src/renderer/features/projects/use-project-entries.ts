import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export const useProjectEntries = (projectId: string | null) => {
  const { subscriptions } = useStarlight();
  useEffect(
    () => (projectId === null ? undefined : subscriptions.entries(projectId)),
    [subscriptions, projectId],
  );
};
