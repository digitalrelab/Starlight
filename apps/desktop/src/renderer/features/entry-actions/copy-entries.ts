import { addToast } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const copied = (failure: string) => ({
  onSuccess: () => addToast({ title: "Copied" }),
  meta: { failure },
});

export const useCopyEntries = (failure: string) => {
  const { mutations } = useStarlight();
  return useMutation({ ...mutations.copyEntries(), ...copied(failure) }).mutate;
};
