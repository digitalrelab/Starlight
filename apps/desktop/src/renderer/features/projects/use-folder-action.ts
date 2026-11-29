import type { EntryRef } from "@starlight/client";
import { toastFailure } from "@starlight/ui";
import { type UseMutationOptions, useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const useFolderAction = <T>(
  failure: string,
  options: UseMutationOptions<T, Error, EntryRef>,
  onDone?: (result: T) => void,
) => {
  const { mutations } = useStarlight();
  const onError = (error: Error) => {
    toastFailure(failure, error.message);
  };
  const pick = useMutation({ ...mutations.pickDirectory(), onError });
  const act = useMutation({ ...options, onError });

  return {
    run: () =>
      pick.mutate(undefined, {
        onSuccess: (root) => {
          if (root) act.mutate(root, onDone && { onSuccess: onDone });
        },
      }),
    pending: pick.isPending || act.isPending,
  };
};
