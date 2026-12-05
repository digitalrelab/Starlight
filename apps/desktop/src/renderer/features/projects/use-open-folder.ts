import type { EntryRef, Project } from "@starlight/client";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";
import { useFolderAction } from "./use-folder-action.ts";

const FAILURE = "Couldn’t open the folder";

export const useOpenFolder = (onOpen?: (projectId: string) => void) => {
  const { mutations } = useStarlight();
  const navigate = useNavigate();
  const enter = ({ id }: Project) =>
    onOpen ? onOpen(id) : void navigate({ to: "/p/$projectId", params: { projectId: id } });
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
