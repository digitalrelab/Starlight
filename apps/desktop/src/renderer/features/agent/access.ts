import type { AgentAccess } from "@starlight/client";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const ACCESS_LEVELS = ["read", "ask", "edit", "full"] as const satisfies ReadonlyArray<AgentAccess>;

export const ACCESS_LABELS: Record<AgentAccess, string> = {
  read: "Read only",
  ask: "Ask first",
  edit: "Edit automatically",
  full: "Full access",
};

export const useSetAccess = () => {
  const { mutations } = useStarlight();
  return useMutation({
    ...mutations.setAgentAccess(),
    meta: { failure: "Couldn’t change the agents’ access" },
  });
};
