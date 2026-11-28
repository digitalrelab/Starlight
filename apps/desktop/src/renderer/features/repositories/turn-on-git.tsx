import type { TrustedRepository } from "@starlight/client";
import { Button } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { GIT_WARNING } from "./git-warning.ts";

interface Props {
  readonly repository: TrustedRepository;
  readonly onCancel: () => void;
  readonly onTurnedOn: () => void;
}

export const TurnOnGit = ({ repository, onCancel, onTurnedOn }: Props) => {
  const { mutations } = useStarlight();
  const { mutate, isPending } = useMutation(mutations.setRepositoryTrusted());
  return (
    <>
      <span className="font-medium">Turn on Git for {repository.name}?</span>
      <p className="text-sm text-subtle">{GIT_WARNING}</p>
      <div className="flex justify-end gap-1">
        <Button onClick={onCancel}>Cancel</Button>
        <Button
          intent="secondary"
          disabled={isPending}
          onClick={() => mutate({ repository, trusted: true }, { onSuccess: onTurnedOn })}
        >
          Turn on
        </Button>
      </div>
    </>
  );
};
