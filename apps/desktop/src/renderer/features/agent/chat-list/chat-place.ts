import { FolderGit2Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type ChatSummary, shortBranchName } from "@starlight/client";
import { SEPARATE_COPY } from "#renderer/features/worktrees/separate-copy.ts";

export const chatPlace = ({ projectId, workingProjectId, branch }: ChatSummary, repositoryName: string) =>
  workingProjectId === projectId
    ? { icon: FolderGit2Icon, label: repositoryName }
    : { ...SEPARATE_COPY, label: branch === null ? SEPARATE_COPY.label : shortBranchName(branch) };
