import {
  GitMergeIcon,
  GitPullRequestClosedIcon,
  GitPullRequestDraftIcon,
  GitPullRequestIcon,
} from "@hugeicons-pro/core-stroke-rounded";
import type { ShownPullRequest } from "./shown-pull-request.ts";

export const STATE_LOOKS = {
  draft: { icon: GitPullRequestDraftIcon, iconLabel: "Draft pull request", color: "text-subtle" },
  open: { icon: GitPullRequestIcon, iconLabel: "Open pull request", color: "text-success" },
  merged: { icon: GitMergeIcon, iconLabel: "Merged pull request", color: "text-discovery" },
  closed: { icon: GitPullRequestClosedIcon, iconLabel: "Closed pull request", color: "text-danger" },
};

const PROBLEM_LOOKS = {
  conflict: { text: "Merge conflict", color: "text-danger" },
  checksFailed: { text: "Checks failed", color: "text-danger" },
  changesRequested: { text: "Changes requested", color: "text-danger" },
};

export const NOTICE_LOOKS = {
  ...PROBLEM_LOOKS,
  ready: { text: "Ready to merge", color: "text-success" },
  merging: { text: "Merging", color: "shimmer-text" },
};

export const problemWith = ({ notice }: ShownPullRequest) =>
  notice && notice in PROBLEM_LOOKS ? NOTICE_LOOKS[notice].text : undefined;
