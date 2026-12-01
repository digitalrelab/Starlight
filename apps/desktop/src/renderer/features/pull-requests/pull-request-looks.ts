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

interface NoticeLook {
  readonly text: string;
  readonly shortText?: string;
  readonly color: string;
  readonly note?: string;
}

export const NOTICE_LOOKS: Readonly<Record<NonNullable<ShownPullRequest["notice"]>, NoticeLook>> = {
  conflict: { text: "Merge conflict", color: "text-danger", note: "Fix the merge conflict to merge." },
  checksFailed: { text: "Checks failed", color: "text-danger", note: "Fix the failed checks to merge." },
  changesRequested: {
    text: "Changes requested",
    color: "text-danger",
    note: "Address the requested changes to merge.",
  },
  ready: { text: "Ready to merge", shortText: "Ready", color: "text-success" },
  merging: { text: "Merging", color: "shimmer-text" },
};
