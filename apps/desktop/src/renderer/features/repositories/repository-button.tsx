import { GitBranchIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { EntryRef, Repository } from "@starlight/client";
import { Icon, Popover, PopoverContent, PopoverTrigger } from "@starlight/ui";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { formatNumber } from "#renderer/lib/format.ts";
import { headLabel } from "./head-label.ts";
import { RepositoryDetails } from "./repository-details.tsx";
import { useRepository } from "./use-repository.ts";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
}

const labelOf = (repository: Repository) => {
  const { name, status } = repository;
  const changed = status._tag === "Checked" && status.total > 0 && `${formatNumber(status.total)} changed`;
  return [name, headLabel(repository), changed].filter(Boolean).join(" · ");
};

export const RepositoryButton = ({ projectId, directory }: Props) => {
  const repository = useRepository(projectId, directory);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate({ from: "/p/$projectId" });
  if (!repository) return null;

  const openChanges = () => {
    setOpen(false);
    void navigate({
      to: ".",
      search: (search) => ({ ...search, changes: { directory } }),
      state: { closesToPrevious: true },
    });
  };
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
        className="max-h-[min(28rem,var(--available-height))] w-80 gap-3"
      >
        <RepositoryDetails repository={repository} onOpenChanges={openChanges} />
      </PopoverContent>
    </Popover>
  );
};
