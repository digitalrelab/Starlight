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

export const ACCESS_DESCRIPTIONS: Record<AgentAccess, string> = {
  read: "Agents can read your projects but can’t change anything",
  ask: "Agents ask before making changes",
  edit: "Agents edit most project files on their own, but ask before other changes",
  full: "Agents can change any file and run any command, and only ask for secrets",
};

export const useSetAccess = () => {
  const { mutations } = useStarlight();
  return useMutation({
    ...mutations.setAgentAccess(),
    meta: { failure: "Couldn’t change the agents’ access" },
  });
};
