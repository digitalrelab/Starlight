import { FolderAddIcon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton } from "@starlight/ui";
import { useNavigate } from "@tanstack/react-router";
import { directoryLink } from "#renderer/features/navigation/entry-links.ts";
import { useAddMount } from "./use-add-mount.ts";

export const AddMountButton = ({ projectId }: { readonly projectId: string }) => {
  const navigate = useNavigate();
  const addMount = useAddMount(projectId, () => navigate(directoryLink(projectId, null)));
  return (
    <IconButton icon={FolderAddIcon} label="Add Folder…" onClick={addMount.run} disabled={addMount.pending} />
  );
};
