import { ArrowUpRight01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { MergeChoice, MergeMethod } from "@starlight/client";
import { Button, buttonStyle, Icon, PopoverContent, Skeleton, Tooltip } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";
import { LineCounts } from "#renderer/features/diffs/line-counts.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { MergeControls } from "./merge-controls.tsx";
import { mergeNote } from "./merge-note.ts";
import { PullRequestCommits } from "./pull-request-commits.tsx";
import { NOTICE_LOOKS } from "./pull-request-looks.ts";
import type { ShownPullRequest } from "./shown-pull-request.ts";

interface Props {
  readonly pullRequest: ShownPullRequest;
  readonly onMerge: (choice: MergeChoice) => void;
}

interface ContentProps extends Props {
  readonly titleId: string;
}

const Content = ({ titleId, pullRequest, onMerge }: ContentProps) => {
  const [reviewed] = useState(pullRequest);
  const [picked, setPicked] = useState<MergeMethod | null>(null);
  const { chatId, number, title, url } = reviewed;
  const { notice, merge: route } = pullRequest;
  const { queries } = useStarlight();
  const { data: details, error, isPending, refetch } = useQuery(queries.pullRequestDetails(chatId, reviewed));
  const { target, head } = details ?? reviewed;
  const note = mergeNote(pullRequest);

  return (
    <>
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="font-medium wrap-anywhere">
          {reveal(title)}
        </h2>
        <div className="flex items-center gap-3 text-sm text-subtle">
          <Tooltip label="Open on GitHub">
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open #${number} on GitHub`}
              className="-mx-1.5 -my-1 flex items-center gap-0.5 rounded-sm px-1.5 py-1 tabular-nums focus-ring highlighted:bg-neutral-subtle-hovered highlighted:text-default"
            >
              #{number}
              <Icon icon={ArrowUpRight01Icon} size={12} />
            </a>
          </Tooltip>
          {details ? <LineCounts {...details.lineTotals} /> : null}
          {isPending ? <Skeleton className="h-2.5 w-14" /> : null}
        </div>
      </div>
      {details ? <PullRequestCommits title={title} {...details} /> : null}
      {isPending ? (
        <div role="status" aria-label="Loading commits" className="flex flex-col gap-2.5 py-1">
          <Skeleton className="h-2.5 w-16" />
          <Skeleton className="h-2.5 w-56" />
        </div>
      ) : null}
      {error ? (
        <div role="alert" className="flex items-center justify-between gap-2">
          <p className="text-subtle">{error.message}</p>
          <Button intent="secondary" className="shrink-0" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : null}
      {notice === "merging" ? (
        <p className={NOTICE_LOOKS.merging.color}>{NOTICE_LOOKS.merging.text}</p>
      ) : null}
      {note ? <p className="wrap-anywhere text-subtle">{note}</p> : null}
      {route?._tag === "Queue" ? (
        <a href={url} target="_blank" rel="noreferrer" className={buttonStyle("success", "self-end")}>
          Merge on GitHub
        </a>
      ) : null}
      {route?._tag === "Direct" && !error ? (
        <MergeControls
          methods={route.methods}
          picked={picked}
          onPick={setPicked}
          target={target}
          onMerge={details && ((method) => onMerge({ number, target, head, method }))}
        />
      ) : null}
    </>
  );
};

export const PullRequestPopover = (props: Props) => {
  const titleId = useId();
  const popup = useRef<HTMLDivElement>(null);
  return (
    <PopoverContent
      ref={popup}
      side="left"
      align="start"
      aria-labelledby={titleId}
      initialFocus={popup}
      className="w-[min(21.25rem,var(--available-width))] gap-4"
    >
      <Content titleId={titleId} {...props} />
    </PopoverContent>
  );
};
