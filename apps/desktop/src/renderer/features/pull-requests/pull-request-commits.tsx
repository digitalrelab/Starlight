import type { PullRequestDetails } from "@starlight/client";
import { ScrollArea } from "@starlight/ui";
import { useId } from "react";
import { formatCount } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";

interface Props extends Pick<PullRequestDetails, "commits" | "partial"> {
  readonly title: string;
}

export const PullRequestCommits = ({ title, commits, partial }: Props) => {
  const labelId = useId();
  const repeatsTitle = !partial && commits.length === 1 && commits[0] === title;
  if (commits.length === 0 || repeatsTitle) return null;

  const count = formatCount(commits.length, "commit");
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <p id={labelId} className="text-sm text-subtle">
        {partial ? `Latest ${count}` : count}
      </p>
      <ScrollArea className="max-h-40">
        <ol aria-labelledby={labelId}>
          {commits.map((subject, index) => (
            <li key={index} className="timeline-item flex gap-1.5">
              <span className="flex h-lh w-step-icon shrink-0 items-center justify-center">
                <span className="size-1.5 rounded-full bg-neutral-bold" />
              </span>
              <span className="min-w-0 wrap-anywhere">{reveal(subject)}</span>
            </li>
          ))}
        </ol>
      </ScrollArea>
    </div>
  );
};
