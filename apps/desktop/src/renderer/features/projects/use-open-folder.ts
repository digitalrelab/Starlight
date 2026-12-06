import type { Project } from "@starlight/client";
import { useNavigate } from "@tanstack/react-router";
import { useStarlight } from "#renderer/lib/context.ts";
import { useFolderAction } from "./use-folder-action.ts";

export const useOpenFolder = (onOpen?: (projectId: string) => void) => {
  const { mutations } = useStarlight();
  const navigate = useNavigate();
  const enter = ({ id }: Project) =>
    onOpen ? onOpen(id) : void navigate({ to: "/p/$projectId", params: { projectId: id } });
  return useFolderAction("Couldn’t open the folder", mutations.openFolder(), enter);
};
