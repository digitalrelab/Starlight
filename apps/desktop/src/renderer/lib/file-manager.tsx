import { FolderOpenIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { fileManagerName } from "./bridge.ts";

export const SHOW_IN_FILE_MANAGER = `Show in ${fileManagerName}`;

export const ShowInFileManagerItem = ({ onClick }: { readonly onClick: () => void }) => (
  <Menu.Item icon={FolderOpenIcon} onClick={onClick}>
    {SHOW_IN_FILE_MANAGER}
  </Menu.Item>
);
