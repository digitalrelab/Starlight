import { useNavigate } from "@tanstack/react-router";
import { directoryLink } from "#renderer/features/navigation/directory-search.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useFolderAction } from "./use-folder-action.ts";

export const useCreateProject = () => {
  const { mutations } = useStarlight();
  const navigate = useNavigate();
  return useFolderAction(mutations.createProject(), ({ id, mounts }) =>
    navigate(directoryLink(id, mounts[0]?.root ?? null)),
  );
};

export type CreateProject = ReturnType<typeof useCreateProject>;
