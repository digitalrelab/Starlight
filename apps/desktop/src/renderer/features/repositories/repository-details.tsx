import type { Repository, RepositoryChange } from "@starlight/client";
import { cn, ListTooltip, ScrollArea } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { locationLink } from "#renderer/features/navigation/entry-links.ts";
import { formatNumber } from "#renderer/lib/format.ts";

const TYPES = {
  added: { label: "Added", className: "text-success" },
  modified: { label: "Modified", className: "text-warning" },
  deleted: { label: "Deleted", className: "text-danger" },
  conflicted: { label: "Conflict", className: "text-danger" },
} as const;

interface ChangeProps {
  readonly change: RepositoryChange;
  readonly onNavigate: () => void;
}

const Change = ({ change: { path, type, target }, onNavigate }: ChangeProps) => {
  const { label, className } = TYPES[type];
  const row = "flex items-baseline gap-3 rounded-md px-2 py-1 text-sm";
  const content = (
    <>
      <span className={cn("w-16 shrink-0", className)}>{label}</span>
      <span className="min-w-0 truncate">{path}</span>
    </>
  );
  return target ? (
    <Link
      {...locationLink(target, target.location)}
      data-tooltip={path}
      onClick={onNavigate}
      className={cn(row, "focus-ring highlighted:bg-neutral-subtle-hovered")}
    >
      {content}
    </Link>
  ) : (
    <div data-tooltip={path} className={cn(row, "text-subtle")}>
      {content}
    </div>
  );
};

interface Props {
  readonly repository: Repository;
  readonly onNavigate: () => void;
}

const Status = ({ repository, onNavigate }: Props) => {
  const { status } = repository;
  switch (status._tag) {
    case "Blocked":
      return (
        <p className="text-sm text-subtle">Can’t show changes because of this repository’s Git settings.</p>
      );
    case "Checking":
      return <p className="text-sm text-subtle">Checking for changes…</p>;
    case "Failed":
      return <p className="text-sm text-danger">{status.message}</p>;
    case "Checked": {
      const more = status.total - status.changes.length;
      if (status.total === 0) return <p className="text-sm text-subtle">No changes.</p>;
      return (
        <ScrollArea className="-mx-2">
          <ListTooltip onlyWhenCutOff>
            {status.changes.map((change) => (
              <Change key={change.path} change={change} onNavigate={onNavigate} />
            ))}
          </ListTooltip>
          {more > 0 ? <p className="px-2 py-1 text-sm text-subtle">…and {formatNumber(more)} more.</p> : null}
        </ScrollArea>
      );
    }
  }
};

export const RepositoryDetails = ({ repository, onNavigate }: Props) => {
  const { name, limitedTo } = repository;

  return (
    <>
      <div className="flex flex-col gap-0.5">
        <span className="truncate font-medium">{name}</span>
        {limitedTo !== null ? (
          <span className="truncate text-sm text-subtle">Only changes in {limitedTo}</span>
        ) : null}
      </div>
      <Status repository={repository} onNavigate={onNavigate} />
    </>
  );
};
