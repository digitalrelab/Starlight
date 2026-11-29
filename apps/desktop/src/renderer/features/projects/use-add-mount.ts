import { useStarlight } from "#renderer/lib/context.ts";
import { useFolderAction } from "./use-folder-action.ts";

export const useAddMount = (projectId: string, onDone?: () => void) => {
  const { mutations } = useStarlight();
  return useFolderAction("Couldn’t add the folder", mutations.addMount(projectId), onDone);
};
