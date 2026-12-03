import type { ChatSummary } from "@starlight/client";
import { headLook } from "#renderer/features/repositories/head.ts";
import { PLACES } from "#renderer/features/worktrees/places.ts";

export const chatPlace = ({ projectId, workingProjectId, head }: ChatSummary) => {
  if (workingProjectId === projectId) return { label: PLACES.project.label };
  return { label: head === null ? PLACES.copy.label : headLook(head).label };
};
