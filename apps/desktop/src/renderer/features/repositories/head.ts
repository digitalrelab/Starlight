import { type RepositoryHead, shortBranchName } from "@starlight/client";
import { GitBranchIcon, GitCommitIcon } from "@starlight/icons";

export const headName = (head: RepositoryHead) => (head._tag === "Branch" ? head.name : head.id);

export const headLook = (head: RepositoryHead) =>
  head._tag === "Branch"
    ? { icon: GitBranchIcon, label: shortBranchName(head.name) }
    : { icon: GitCommitIcon, label: head.id };
