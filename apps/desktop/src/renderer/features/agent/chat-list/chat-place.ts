import { FolderGit2Icon, GitCommitIcon } from "@hugeicons-pro/core-stroke-rounded";
import { type ChatSummary, shortBranchName } from "@starlight/client";
import { SEPARATE_COPY } from "#renderer/features/worktrees/separate-copy.ts";

export const chatPlace = ({ projectId, workingProjectId, head }: ChatSummary, repositoryName: string) => {
  if (workingProjectId === projectId) return { icon: FolderGit2Icon, label: repositoryName };
  if (head === null) return SEPARATE_COPY;
  return head._tag === "Branch"
    ? { icon: SEPARATE_COPY.icon, label: shortBranchName(head.name) }
    : { icon: GitCommitIcon, label: head.id };
};
