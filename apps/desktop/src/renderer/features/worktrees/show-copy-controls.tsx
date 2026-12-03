import { FolderOpenIcon } from "@starlight/icons";
import { IconButton } from "@starlight/ui";
import { SHOW_IN_FILE_MANAGER, ShowInFileManagerItem } from "#renderer/lib/file-manager.tsx";
import { useShowCopy } from "./use-show-copy.ts";

interface Props {
  readonly copyId: string;
}

export const ShowCopyButton = ({ copyId }: Props) => {
  const show = useShowCopy();
  return (
    <IconButton size="sm" icon={FolderOpenIcon} label={SHOW_IN_FILE_MANAGER} onClick={() => show(copyId)} />
  );
};

export const ShowCopyMenuItem = ({ copyId }: Props) => {
  const show = useShowCopy();
  return <ShowInFileManagerItem onClick={() => show(copyId)} />;
};
