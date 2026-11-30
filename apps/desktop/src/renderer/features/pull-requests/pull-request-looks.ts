import {
  GitMergeIcon,
  GitPullRequestClosedIcon,
  GitPullRequestDraftIcon,
  GitPullRequestIcon,
} from "@hugeicons-pro/core-stroke-rounded";
import type { PullRequest } from "@starlight/client";

export const STATE_LOOKS = {
  draft: { icon: GitPullRequestDraftIcon, iconLabel: "Draft pull request", color: "text-subtle" },
  open: { icon: GitPullRequestIcon, iconLabel: "Open pull request", color: "text-success" },
  merged: { icon: GitMergeIcon, iconLabel: "Merged pull request", color: "text-discovery" },
  closed: { icon: GitPullRequestClosedIcon, iconLabel: "Closed pull request", color: "text-danger" },
};

export const NOTICE_LOOKS = {
  conflict: { text: "Merge conflict", color: "text-danger" },
  checksFailed: { text: "Checks failed", color: "text-danger" },
  changesRequested: { text: "Changes requested", color: "text-danger" },
  ready: { text: "Ready to merge", color: "text-success" },
};

export const problemWith = ({ notice }: PullRequest) =>
  notice === null || notice === "ready" ? undefined : NOTICE_LOOKS[notice].text;
