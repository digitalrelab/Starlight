import { type Chat, type PullRequest, shortBranchName } from "@starlight/client";
import { cn, Icon, rowStyle, useLingeringPopup } from "@starlight/ui";
import { useIsMutating, useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { MergeButton, MergeQueueLink } from "#renderer/features/pull-requests/merge-button.tsx";
import { problemWith, STATE_LOOKS } from "#renderer/features/pull-requests/pull-request-looks.ts";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props {
  readonly chat: Chat;
  readonly pullRequest: PullRequest;
  readonly mergeAllowed: boolean;
  readonly className?: string;
}

export const PullRequestRow = ({ chat, pullRequest, mergeAllowed, className }: Props) => {
  const { branch, number, state, url } = pullRequest;
  const { mutations } = useStarlight();
  const options = mutations.mergePullRequest(chat.projectId, chat.id, number);
  const { mutate: merge } = useMutation({ ...options, meta: { failure: `Couldn’t merge #${number}` } });
  const merging = useIsMutating({ mutationKey: options.mutationKey }) > 0;
  const route = mergeAllowed ? pullRequest.merge : null;
  const methods = route?._tag === "Direct" ? route.methods : [];
  const { shown, popup } = useLingeringPopup(methods.length > 0 || merging);
  const queued = !shown && route?._tag === "Queue";
  const link = useRef<HTMLAnchorElement>(null);
  const look = STATE_LOOKS[state];
  const problem = problemWith(pullRequest);

  return (
    <div className="relative">
      <a
        ref={link}
        href={url}
        target="_blank"
        rel="noreferrer"
        title={[branch, problem].filter(Boolean).join("\n")}
        className={cn(
          rowStyle(),
          "focus-visible:ring-inset focus-ring highlighted:bg-neutral-subtle-hovered",
          (shown || queued) && "pr-17",
          className,
        )}
      >
        <Icon icon={look.icon} className={look.color} role="img" aria-label={look.iconLabel} />
        <span className="min-w-0 flex-1 truncate">{shortBranchName(branch)}</span>
        {problem ? (
          <span role="img" aria-label={problem} className="size-1.5 shrink-0 rounded-full bg-danger-bold" />
        ) : null}
        <span className="shrink-0 text-sm text-subtle tabular-nums">#{number}</span>
      </a>
      {shown ? (
        <MergeButton
          pullRequest={pullRequest}
          methods={methods}
          merging={merging}
          popup={popup}
          row={link}
          onMerge={merge}
        />
      ) : null}
      {queued ? <MergeQueueLink pullRequest={pullRequest} /> : null}
    </div>
  );
};
