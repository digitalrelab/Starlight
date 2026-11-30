import { FolderGit2Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatSummary } from "@starlight/client";
import { headLook } from "#renderer/features/repositories/head.ts";
import { PLACES } from "#renderer/features/worktrees/places.ts";

export const chatPlace = ({ projectId, workingProjectId, head }: ChatSummary, repositoryName: string) => {
  if (workingProjectId === projectId) return { icon: FolderGit2Icon, label: repositoryName };
  return head === null ? PLACES.copy : headLook(head);
};
