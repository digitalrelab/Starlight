import { type Chat, type MergeChoice, shortBranchName } from "@starlight/client";
import { cn, Icon, Popover, PopoverTrigger, rowStyle, Tooltip } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { NOTICE_LOOKS, STATE_LOOKS } from "#renderer/features/pull-requests/pull-request-looks.ts";
import { PullRequestPopover } from "#renderer/features/pull-requests/pull-request-popover.tsx";
import type { ShownPullRequest } from "#renderer/features/pull-requests/shown-pull-request.ts";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props {
  readonly chat: Chat;
  readonly pullRequest: ShownPullRequest;
  readonly className?: string;
}

export const PullRequestRow = ({ chat, pullRequest, className }: Props) => {
  const { branch, number, state, notice } = pullRequest;
  const { mutations } = useStarlight();
  const { mutate } = useMutation({
    ...mutations.mergePullRequest(chat.projectId, chat.id),
    meta: { failure: `Couldn’t merge #${number}` },
  });
  const [open, setOpen] = useState(false);
  const [reviewed, setReviewed] = useState(pullRequest);
  const look = STATE_LOOKS[state];
  const status = notice ? NOTICE_LOOKS[notice] : null;
  const shortBranch = shortBranchName(branch);
  const shortened = shortBranch !== branch;

  const changeOpen = (next: boolean) => {
    if (next) setReviewed(pullRequest);
    setOpen(next);
  };

  const merge = (choice: MergeChoice) => {
    setOpen(false);
    mutate(choice);
  };

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <Tooltip label={open ? undefined : branch} onlyWhenCutOff={!shortened} side="left">
        <PopoverTrigger
          aria-description={shortened ? branch : undefined}
          className={cn(
            rowStyle(),
            "w-full text-left focus-visible:ring-inset focus-ring highlighted:bg-neutral-subtle-hovered",
            className,
          )}
        >
          <Icon icon={look.icon} className={look.color} role="img" aria-label={look.iconLabel} />
          <span className="min-w-0 flex-1 truncate">{shortBranch}</span>
          <span className={cn("shrink-0 text-sm tabular-nums", status?.color ?? "text-subtle")}>
            {status ? (status.shortText ?? status.text) : `#${number}`}
          </span>
        </PopoverTrigger>
      </Tooltip>
      <PullRequestPopover pullRequest={pullRequest} reviewed={reviewed} onMerge={merge} />
    </Popover>
  );
};
