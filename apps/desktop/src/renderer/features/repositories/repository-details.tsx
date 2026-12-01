import type { Repository, RepositoryChange } from "@starlight/client";
import { Button, cn, ScrollArea, Tooltip } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { locationLink } from "#renderer/features/navigation/entry-links.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatNumber } from "#renderer/lib/format.ts";
import { ReviewSettings } from "./review-settings.tsx";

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
  return (
    <Tooltip label={path} onlyWhenCutOff onlyOnPause>
      {target ? (
        <Link
          {...locationLink(target, target.location)}
          onClick={onNavigate}
          className={cn(row, "focus-ring highlighted:bg-neutral-subtle-hovered")}
        >
          {content}
        </Link>
      ) : (
        <div className={cn(row, "text-subtle")}>{content}</div>
      )}
    </Tooltip>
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
      return <ReviewSettings repository={repository} settings={status.settings} />;
    case "Checking":
      return <p className="text-sm text-subtle">Checking for changes…</p>;
    case "Failed":
      return <p className="text-sm text-danger">{status.message}</p>;
    case "Checked": {
      const more = status.total - status.changes.length;
      if (status.total === 0) return <p className="text-sm text-subtle">No changes.</p>;
      return (
        <ScrollArea className="-mx-2">
          {status.changes.map((change) => (
            <Change key={change.path} change={change} onNavigate={onNavigate} />
          ))}
          {more > 0 ? <p className="px-2 py-1 text-sm text-subtle">…and {formatNumber(more)} more.</p> : null}
        </ScrollArea>
      );
    }
  }
};

export const RepositoryDetails = ({ repository, onNavigate }: Props) => {
  const { mutations } = useStarlight();
  const { mutate, isPending } = useMutation({
    ...mutations.revokeGitSettings(),
    meta: { failure: "Couldn’t stop allowing the settings" },
  });
  const { id, name, limitedTo, hasAllowedSettings } = repository;

  return (
    <>
      <div className="flex flex-col gap-0.5">
        <span className="truncate font-medium">{name}</span>
        {limitedTo !== null ? (
          <span className="truncate text-sm text-subtle">Only changes in {limitedTo}</span>
        ) : null}
      </div>
      <Status repository={repository} onNavigate={onNavigate} />
      {hasAllowedSettings ? (
        <div className="flex shrink-0 justify-end">
          <Button disabled={isPending} onClick={() => mutate(id)}>
            Stop allowing its settings
          </Button>
        </div>
      ) : null}
    </>
  );
};
