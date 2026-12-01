import { type Chat, shortBranchName } from "@starlight/client";
import { cn, Icon, rowStyle, Tooltip, useLingeringPopup } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { MergeButton, MergeQueueLink } from "#renderer/features/pull-requests/merge-button.tsx";
import { problemWith, STATE_LOOKS } from "#renderer/features/pull-requests/pull-request-looks.ts";
import type { ShownPullRequest } from "#renderer/features/pull-requests/shown-pull-request.ts";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props {
  readonly chat: Chat;
  readonly pullRequest: ShownPullRequest;
  readonly className?: string;
}

export const PullRequestRow = ({ chat, pullRequest, className }: Props) => {
  const { branch, number, state, url, notice, merge: route } = pullRequest;
  const { mutations } = useStarlight();
  const { mutate: merge } = useMutation({
    ...mutations.mergePullRequest(chat.projectId, chat.id),
    meta: { failure: `Couldn’t merge #${number}` },
  });
  const methods = route?._tag === "Direct" ? route.methods : [];
  const { shown, popup } = useLingeringPopup(methods.length > 0 || notice === "merging");
  const queued = !shown && route?._tag === "Queue";
  const link = useRef<HTMLAnchorElement>(null);
  const look = STATE_LOOKS[state];
  const problem = problemWith(pullRequest);
  const shortBranch = shortBranchName(branch);
  const shortened = shortBranch !== branch;

  return (
    <div className="relative">
      <Tooltip
        label={[branch, problem].filter(Boolean).join("\n")}
        onlyWhenCutOff={!shortened && !problem}
        side="left"
      >
        <a
          ref={link}
          href={url}
          target="_blank"
          rel="noreferrer"
          aria-description={shortened ? branch : undefined}
          className={cn(
            rowStyle(),
            "focus-visible:ring-inset focus-ring highlighted:bg-neutral-subtle-hovered",
            (shown || queued) && "pr-17",
            className,
          )}
        >
          <Icon icon={look.icon} className={look.color} role="img" aria-label={look.iconLabel} />
          <span className="min-w-0 flex-1 truncate">{shortBranch}</span>
          {problem ? (
            <span role="img" aria-label={problem} className="size-1.5 shrink-0 rounded-full bg-danger-bold" />
          ) : null}
          <span className="shrink-0 text-sm text-subtle tabular-nums">#{number}</span>
        </a>
      </Tooltip>
      {shown ? (
        <MergeButton pullRequest={pullRequest} methods={methods} popup={popup} row={link} onMerge={merge} />
      ) : null}
      {queued ? <MergeQueueLink pullRequest={pullRequest} /> : null}
    </div>
  );
};
