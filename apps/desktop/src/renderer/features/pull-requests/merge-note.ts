import type { ShownPullRequest } from "./shown-pull-request.ts";

const NOTICE_NOTES = {
  conflict: "Fix the merge conflict to merge.",
  checksFailed: "Fix the failed checks to merge.",
  changesRequested: "Address the requested changes to merge.",
  ready: null,
  merging: null,
};

const HOLD_NOTES = {
  replying: "You can merge when the agent finishes.",
  uncommitted: "Commit the remaining changes to merge.",
};

export const mergeNote = ({ state, target, notice, hold, checking }: ShownPullRequest) => {
  if (state === "merged") return `Merged into ${target}`;
  if (state === "closed") return "Closed without merging";
  if (notice) return NOTICE_NOTES[notice];
  if (hold) return HOLD_NOTES[hold];
  if (state === "draft") return "This is still a draft.";
  return checking ? "GitHub is still checking it." : null;
};
