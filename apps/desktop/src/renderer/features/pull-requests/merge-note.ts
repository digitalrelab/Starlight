import { NOTICE_LOOKS } from "./pull-request-looks.ts";
import type { ShownPullRequest } from "./shown-pull-request.ts";

const HOLD_NOTES = {
  replying: "You can merge when the agent finishes.",
  uncommitted: "Commit the remaining changes to merge.",
};

export const mergeNote = ({ state, target, notice, hold, checking }: ShownPullRequest) => {
  if (state === "merged") return `Merged into ${target}`;
  if (state === "closed") return "Closed without merging";
  if (notice) return NOTICE_LOOKS[notice].note;
  if (hold) return HOLD_NOTES[hold];
  if (state === "draft") return "This pull request is still a draft.";
  return checking ? "GitHub is still checking this pull request." : null;
};
