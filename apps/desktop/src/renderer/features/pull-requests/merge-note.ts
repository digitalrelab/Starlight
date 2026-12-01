import { NOTICE_LOOKS } from "./pull-request-looks.ts";
import type { ShownPullRequest } from "./shown-pull-request.ts";

const HOLD_NOTES = {
  replying: "You can merge when the agent finishes.",
  uncommitted: "Commit the remaining changes to merge.",
};

const settledNote = ({ state, target, notice, hold }: ShownPullRequest) => {
  if (state === "merged") return `Merged into ${target}`;
  if (state === "closed") return "Closed without merging";
  if (notice) return NOTICE_LOOKS[notice].note;
  if (hold) return HOLD_NOTES[hold];
  return state === "draft" ? "This pull request is still a draft." : null;
};

export const mergeNote = (pullRequest: ShownPullRequest) => {
  if (pullRequest.notice === "merging") return NOTICE_LOOKS.merging;
  const text = settledNote(pullRequest);
  if (text) return { text, color: "text-subtle" };
  return pullRequest.checking
    ? { text: "GitHub is checking this pull request…", color: "shimmer-text" }
    : null;
};
