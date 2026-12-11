import type { Entry } from "@starlight/client";
import { useMutation } from "@tanstack/react-query";
import { copied } from "#renderer/lib/clipboard.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const useCopyEntries = (failure: string) => {
  const { mutations } = useStarlight();
  const { mutate } = useMutation({ ...mutations.copyEntries(), ...copied(failure) });
  return (entries: ReadonlyArray<Pick<Entry, "ref">>) => {
    const [first, ...rest] = entries;
    if (first) mutate([first.ref, ...rest.map(({ ref }) => ref)]);
  };
};
