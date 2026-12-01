import { useMatch } from "@tanstack/react-router";
import { useEffect } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

export const useProjectEntries = (projectId: string | null) => {
  const { subscriptions } = useStarlight();
  useEffect(
    () => (projectId === null ? undefined : subscriptions.entries(projectId)),
    [subscriptions, projectId],
  );
};

export const useOtherProjectEntries = (projectId: string | null) => {
  const pageProject = useMatch({
    from: "/_app/p/$projectId",
    shouldThrow: false,
    select: ({ params }) => params.projectId,
  });
  useProjectEntries(projectId === pageProject ? null : projectId);
};
