import { FolderGit2Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatSummary } from "@starlight/client";
import { headLook } from "#renderer/features/repositories/head-look.ts";
import { SEPARATE_COPY } from "#renderer/features/worktrees/separate-copy.ts";

export const chatPlace = ({ projectId, workingProjectId, head }: ChatSummary, repositoryName: string) => {
  if (workingProjectId === projectId) return { icon: FolderGit2Icon, label: repositoryName };
  return head === null ? SEPARATE_COPY : headLook(head);
};
