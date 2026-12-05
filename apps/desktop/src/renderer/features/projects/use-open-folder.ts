import type { EntryRef, Project } from "@starlight/client";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { useEnterProject } from "./use-create-project.ts";
import { useFolderAction } from "./use-folder-action.ts";

const FAILURE = "Couldn’t open the folder";

export const useOpenFolder = () => {
  const { mutations } = useStarlight();
  const enterProject = useEnterProject();
  const enter = ({ id }: Project) => enterProject(id);
  const opening = useMutation({ ...mutations.openFolder(), meta: { failure: FAILURE } });
  const choosing = useFolderAction(FAILURE, mutations.openFolder(), enter);
  const pending = opening.isPending || choosing.pending;

  return {
    open: (folder: EntryRef) => {
      if (!pending) opening.mutate(folder, { onSuccess: enter });
    },
    choose: () => {
      if (!pending) choosing.run();
    },
    pending,
  };
};
