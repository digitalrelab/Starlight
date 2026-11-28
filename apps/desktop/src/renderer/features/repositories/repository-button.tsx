import { GitBranchIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { EntryRef, Repository } from "@starlight/client";
import { Icon, Popover, PopoverContent, PopoverTrigger } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatNumber } from "#renderer/lib/format.ts";
import { RepositoryDetails } from "./repository-details.tsx";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
}

const labelOf = ({ name, head, status }: Repository) =>
  [
    name,
    ...(head ? [head._tag === "Branch" ? head.name : head.id] : []),
    ...(status._tag === "Checked" && status.total > 0 ? [`${formatNumber(status.total)} changed`] : []),
  ].join(" · ");

export const RepositoryButton = ({ projectId, directory }: Props) => {
  const { queries, subscriptions } = useStarlight();
  const { data: repository } = useQuery(queries.repository(projectId, directory));
  const [open, setOpen] = useState(false);
  const subscribe = useEffectEvent(() => subscriptions.repository(projectId, directory));
  useEffect(() => subscribe(), []);
  if (!repository) return null;

  const label = labelOf(repository);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="-mx-1 flex min-w-0 items-center gap-1 rounded-sm px-1 focus-ring highlighted:bg-neutral-subtle-hovered highlighted:text-default">
        <Icon icon={GitBranchIcon} size={12} className="shrink-0" />
        <span className="truncate">{label}</span>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        aria-label={label}
        className="max-h-[min(28rem,var(--available-height))] w-96 gap-3"
      >
        <RepositoryDetails repository={repository} onNavigate={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
};
