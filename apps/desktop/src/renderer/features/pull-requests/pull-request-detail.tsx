import {
  GitMergeIcon,
  GitPullRequestClosedIcon,
  GitPullRequestDraftIcon,
  GitPullRequestIcon,
} from "@hugeicons-pro/core-stroke-rounded";
import { type PullRequest, shortBranchName } from "@starlight/client";

const STATES = {
  draft: { icon: GitPullRequestDraftIcon, iconLabel: "Draft pull request", color: undefined },
  open: { icon: GitPullRequestIcon, iconLabel: "Open pull request", color: "text-success" },
  merged: { icon: GitMergeIcon, iconLabel: "Merged pull request", color: "text-discovery" },
  closed: { icon: GitPullRequestClosedIcon, iconLabel: "Closed pull request", color: "text-danger" },
};

const NOTICES = {
  conflict: { text: "Merge conflict", color: "text-danger" },
  checksFailed: { text: "Checks failed", color: "text-danger" },
  changesRequested: { text: "Changes requested", color: "text-danger" },
  ready: { text: "Ready to merge", color: "text-success" },
};

export const pullRequestDetail = ({ branch, number, state, notice }: PullRequest) => ({
  ...STATES[state],
  label: (
    <>
      <span className="tabular-nums">#{number}</span>
      {" · "}
      {notice ? (
        <span className={NOTICES[notice].color}>{NOTICES[notice].text}</span>
      ) : (
        shortBranchName(branch)
      )}
    </>
  ),
});
