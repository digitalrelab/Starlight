import type { PullRequest, RepositoryHead } from "@starlight/client";

export const pullRequestOf = (head: RepositoryHead | null, pullRequests: ReadonlyArray<PullRequest>) =>
  head?._tag === "Branch" ? pullRequests.find(({ branch }) => branch === head.name) : undefined;
