import type { EntryRef, Project } from "@starlight/client";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useFolderAction } from "#renderer/features/projects/use-folder-action.ts";
import { useStarlight } from "#renderer/lib/context.ts";

const FAILURE = "Couldn’t open the folder";

export const useOpenFolder = () => {
  const navigate = useNavigate();
  const { mutations } = useStarlight();
  const enter = ({ id }: Project) => void navigate({ to: "/p/$projectId", params: { projectId: id } });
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
