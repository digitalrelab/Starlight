import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { useShowInFileManager } from "#renderer/lib/file-manager.tsx";

const failure = "Couldn’t show the separate copy’s folder";

export const useShowCopy = () => {
  const { mutations } = useStarlight();
  return useMutation({ ...mutations.showCopyInFileManager(), meta: { failure } }).mutate;
};

export const useShowCopyFolder = () => useShowInFileManager(failure);
