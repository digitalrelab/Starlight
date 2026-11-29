import { FolderAddIcon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton } from "@starlight/ui";
import { useNavigate } from "@tanstack/react-router";
import { directoryLink } from "#renderer/features/navigation/entry-links.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useFolderAction } from "./use-folder-action.ts";

export const AddMountButton = ({ projectId }: { readonly projectId: string }) => {
  const { mutations } = useStarlight();
  const navigate = useNavigate();
  const addMount = useFolderAction("Couldn’t add the folder", mutations.addMount(projectId), () =>
    navigate(directoryLink(projectId, null)),
  );
  return (
    <IconButton icon={FolderAddIcon} label="Add Folder…" onClick={addMount.run} disabled={addMount.pending} />
  );
};
