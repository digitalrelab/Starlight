import type { PullRequestMerged } from "@starlight/client";
import { STATE_LOOKS } from "#renderer/features/pull-requests/pull-request-looks.ts";
import { StepLine } from "./step-line.tsx";

export const PullRequestMergedLine = ({ part }: { readonly part: PullRequestMerged }) => {
  const { number, target, by } = part;
  return (
    <StepLine look={STATE_LOOKS.merged}>
      <span className="truncate">
        {by === "User" ? `You merged #${number} into ${target}` : `#${number} was merged into ${target}`}
      </span>
    </StepLine>
  );
};
