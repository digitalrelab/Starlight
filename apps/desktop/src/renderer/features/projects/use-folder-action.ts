import type { EntryRef } from "@starlight/client";
import { type UseMutationOptions, useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const useFolderAction = <T>(
  failure: string,
  options: UseMutationOptions<T, Error, EntryRef>,
  onDone?: (result: T) => void,
) => {
  const { mutations } = useStarlight();
  const meta = { failure };
  const act = useMutation({ ...options, meta });
  const pick = useMutation({
    ...mutations.pickDirectory(),
    meta,
    onSuccess: (root) => {
      if (root) act.mutate(root, onDone && { onSuccess: onDone });
    },
  });

  return { run: () => pick.mutate(), pending: pick.isPending || act.isPending };
};
