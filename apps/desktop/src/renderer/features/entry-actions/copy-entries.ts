import type { Entry } from "@starlight/client";
import { addToast } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const copied = (failure: string) => ({
  onSuccess: () => addToast({ title: "Copied" }),
  meta: { failure },
});

export const useCopyEntries = (failure: string) => {
  const { mutations } = useStarlight();
  const { mutate } = useMutation({ ...mutations.copyEntries(), ...copied(failure) });
  return (entries: ReadonlyArray<Pick<Entry, "ref">>) => {
    const [first, ...rest] = entries;
    if (first) mutate([first.ref, ...rest.map(({ ref }) => ref)]);
  };
};
