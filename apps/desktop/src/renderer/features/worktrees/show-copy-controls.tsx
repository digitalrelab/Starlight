import { FolderOpenIcon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, Menu } from "@starlight/ui";
import { SHOW_COPY_LABEL, useShowCopy } from "./use-show-copy.ts";

interface Props {
  readonly copyId: string;
}

export const ShowCopyButton = ({ copyId }: Props) => {
  const show = useShowCopy();
  return <IconButton size="sm" icon={FolderOpenIcon} label={SHOW_COPY_LABEL} onClick={() => show(copyId)} />;
};

export const ShowCopyMenuItem = ({ copyId }: Props) => {
  const show = useShowCopy();
  return (
    <Menu.Item icon={FolderOpenIcon} onClick={() => show(copyId)}>
      {SHOW_COPY_LABEL}
    </Menu.Item>
  );
};
