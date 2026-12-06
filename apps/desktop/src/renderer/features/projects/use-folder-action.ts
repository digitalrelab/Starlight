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
  const apply = (folder: EntryRef) => act.mutate(folder, onDone && { onSuccess: onDone });
  const pick = useMutation({
    ...mutations.pickDirectory(),
    meta,
    onSuccess: (root) => {
      if (root) apply(root);
    },
  });
  const pending = pick.isPending || act.isPending;

  return {
    choose: () => {
      if (!pending) pick.mutate();
    },
    apply: (folder: EntryRef) => {
      if (!pending) apply(folder);
    },
    pending,
  };
};
