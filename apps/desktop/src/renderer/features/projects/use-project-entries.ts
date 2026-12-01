import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { usePageProjectId } from "./use-current-project.ts";

export const useProjectEntries = (projectId: string | null) => {
  const { subscriptions } = useStarlight();
  useEffect(
    () => (projectId === null ? undefined : subscriptions.entries(projectId)),
    [subscriptions, projectId],
  );
};

export const useOtherProjectEntries = (projectId: string | null) => {
  const pageProjectId = usePageProjectId();
  useProjectEntries(projectId === pageProjectId ? null : projectId);
};
