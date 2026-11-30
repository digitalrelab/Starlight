import type { EntryRef, Repository } from "@starlight/client";
import { Button, buttonStyle } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatCount } from "#renderer/lib/format.ts";
import { ReviewSettings } from "./review-settings.tsx";

interface Props {
  readonly repository: Repository;
  readonly directory: EntryRef;
  readonly onNavigate: () => void;
}

const Status = ({ repository, directory, onNavigate }: Props) => {
  const { status } = repository;
  switch (status._tag) {
    case "Blocked":
      return <ReviewSettings repository={repository} settings={status.settings} />;
    case "Checking":
      return <p className="text-sm text-subtle">Checking for changes…</p>;
    case "Failed":
      return <p className="text-sm text-danger">{status.message}</p>;
    case "Checked":
      if (status.total === 0) return <p className="text-sm text-subtle">No changes.</p>;
      return (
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
      );
  }
};

export const RepositoryDetails = (props: Props) => {
  const { mutations } = useStarlight();
  const { mutate, isPending } = useMutation({
    ...mutations.revokeGitSettings(),
    meta: { failure: "Couldn’t stop allowing the settings" },
  });
  const { id, name, limitedTo, hasAllowedSettings } = props.repository;

  return (
    <>
      <div className="flex flex-col gap-0.5">
        <span className="truncate font-medium">{name}</span>
        {limitedTo !== null ? (
          <span className="truncate text-sm text-subtle">Only changes in {limitedTo}</span>
        ) : null}
      </div>
      <Status {...props} />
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
