import type { EntryRef, Repository } from "@starlight/client";
import { Button, buttonStyle } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatCount } from "#renderer/lib/format.ts";
import { RepositoryStatus } from "./repository-status.tsx";

interface Props {
  readonly repository: Repository;
  readonly directory: EntryRef;
  readonly onNavigate: () => void;
}

export const RepositoryDetails = ({ repository, directory, onNavigate }: Props) => {
  const { mutations } = useStarlight();
  const { mutate, isPending } = useMutation({
    ...mutations.revokeGitSettings(),
    meta: { failure: "Couldn’t stop allowing the settings" },
  });
  const { id, name, limitedTo, hasAllowedSettings, status } = repository;

  return (
    <>
      <div className="flex flex-col gap-0.5">
        <span className="truncate font-medium">{name}</span>
        {limitedTo !== null ? (
          <span className="truncate text-sm text-subtle">Only changes in {limitedTo}</span>
        ) : null}
      </div>
      <RepositoryStatus repository={repository} />
      {status._tag === "Checked" && status.total > 0 ? (
        <div className="flex items-center gap-2">
          <span className="mr-auto tabular-nums">
            {formatCount(status.total, "change")}
            {status.conflicts > 0 ? (
              <span className="text-warning"> · {formatCount(status.conflicts, "conflict")}</span>
            ) : null}
          </span>
          <Link
            from="/p/$projectId"
            to="."
            search={(search) => ({ ...search, changes: { directory } })}
            state={{ closesToPrevious: true }}
            className={buttonStyle("secondary")}
            onClick={onNavigate}
          >
            View
          </Link>
        </div>
      ) : null}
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
