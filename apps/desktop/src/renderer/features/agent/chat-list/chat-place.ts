import type { ChatSummary } from "@starlight/client";
import { FolderGitIcon } from "@starlight/icons";
import { headLook } from "#renderer/features/repositories/head.ts";
import { PLACES } from "#renderer/features/worktrees/places.ts";

export const chatPlace = ({ projectId, workingProjectId, head }: ChatSummary, repositoryName: string) => {
  if (workingProjectId === projectId) return { icon: FolderGitIcon, label: repositoryName };
  return head === null ? PLACES.copy : headLook(head);
};
