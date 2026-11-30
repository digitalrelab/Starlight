import type { Repository } from "@starlight/client";
import { Button } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { StatusRow } from "./repository-row.tsx";
import { ReviewSettings } from "./review-settings.tsx";

interface Props {
  readonly repository: Repository;
  readonly onOpenChanges: () => void;
}

export const RepositoryDetails = ({ repository, onOpenChanges }: Props) => {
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
      {status._tag === "Blocked" ? (
        <ReviewSettings repository={repository} settings={status.settings} />
      ) : (
        <div className="-mx-1.5">
          <StatusRow status={status} onOpenChanges={onOpenChanges} />
        </div>
      )}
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
