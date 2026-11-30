import { FolderGit2Icon, GitBranchIcon } from "@hugeicons-pro/core-stroke-rounded";
import { type ChatSummary, shortBranchName } from "@starlight/client";

export const chatPlace = ({ projectId, workingProjectId, branch }: ChatSummary, repositoryName: string) =>
  workingProjectId === projectId
    ? { icon: FolderGit2Icon, label: repositoryName }
    : { icon: GitBranchIcon, label: branch === null ? "Separate copy" : shortBranchName(branch) };
