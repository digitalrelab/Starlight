import { FolderOpenIcon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, Menu } from "@starlight/ui";
import { SHOW_IN_FILE_MANAGER } from "#renderer/lib/file-manager.ts";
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
  return (
    <Menu.Item icon={FolderOpenIcon} onClick={() => show(copyId)}>
      {SHOW_IN_FILE_MANAGER}
    </Menu.Item>
  );
};
