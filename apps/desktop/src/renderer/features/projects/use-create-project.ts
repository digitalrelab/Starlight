import { useNavigate } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";
import { useFolderAction } from "./use-folder-action.ts";

export const useCreateProject = (onCreated?: (projectId: string) => void) => {
  const { mutations } = useStarlight();
  const navigate = useNavigate();
  return useFolderAction("Couldn’t create the project", mutations.createProject(), ({ id }) => {
    if (onCreated) onCreated(id);
    else void navigate({ to: "/p/$projectId", params: { projectId: id } });
  });
};
