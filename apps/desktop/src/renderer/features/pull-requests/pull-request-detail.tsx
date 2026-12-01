import { shortBranchName } from "@starlight/client";
import { NOTICE_LOOKS, STATE_LOOKS } from "./pull-request-looks.ts";
import type { ShownPullRequest } from "./shown-pull-request.ts";

export const pullRequestDetail = ({ branch, number, state, notice }: ShownPullRequest) => ({
  ...STATE_LOOKS[state],
  label: (
    <>
      <span className="tabular-nums">#{number}</span>
      {" · "}
      {notice ? (
        <span className={NOTICE_LOOKS[notice].color}>{NOTICE_LOOKS[notice].text}</span>
      ) : (
        shortBranchName(branch)
      )}
    </>
  ),
});
