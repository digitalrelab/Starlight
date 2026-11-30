import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

export const SHOW_COPY_LABEL = "Show in Finder";

const meta = { failure: "Couldn’t show the separate copy" };

export const useShowCopy = () => {
  const { mutations } = useStarlight();
  return useMutation({ ...mutations.showCopyInFinder(), meta }).mutate;
};

export const useShowCopyFolder = () => {
  const { mutations } = useStarlight();
  return useMutation({ ...mutations.showInFinder(), meta }).mutate;
};
