import type { EntryRef } from "@starlight/client";
import { FolderOpenIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { fileManagerName } from "#renderer/lib/bridge.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { SHOW_IN_FILE_MANAGER } from "#renderer/lib/file-manager.ts";

const meta = { failure: `Couldn’t show it in ${fileManagerName}` };

export const ShowInFileManagerMenuItem = ({ entry }: { readonly entry: EntryRef }) => {
  const { mutations } = useStarlight();
  const { mutate } = useMutation({ ...mutations.showInFileManager(), meta });
  return (
    <Menu.Item icon={FolderOpenIcon} onClick={() => mutate(entry)}>
      {SHOW_IN_FILE_MANAGER}
    </Menu.Item>
  );
};
