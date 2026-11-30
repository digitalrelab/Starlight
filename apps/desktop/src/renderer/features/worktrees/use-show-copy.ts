import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

const meta = { failure: "Couldn’t show the separate copy’s folder" };

export const useShowCopy = () => {
  const { mutations } = useStarlight();
  return useMutation({ ...mutations.showCopyInFileManager(), meta }).mutate;
};

export const useShowCopyFolder = () => {
  const { mutations } = useStarlight();
  return useMutation({ ...mutations.showInFileManager(), meta }).mutate;
};
