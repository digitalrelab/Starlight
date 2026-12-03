import type { EntryRef } from "@starlight/client";
import { FolderOpenIcon } from "@starlight/icons";
import { IconButton, Menu } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { fileManagerName } from "./bridge.ts";
import { useStarlight } from "./context.ts";

export const SHOW_IN_FILE_MANAGER = `Show in ${fileManagerName}`;

const meta = { failure: `Couldn’t show the item in ${fileManagerName}` };

interface EntryProps {
  readonly entry: EntryRef;
}

const useShowEntry = () => {
  const { mutations } = useStarlight();
  return useMutation({ ...mutations.showInFileManager(), meta }).mutate;
};

export const ShowInFileManagerItem = ({ onClick }: { readonly onClick: () => void }) => (
  <Menu.Item icon={FolderOpenIcon} onClick={onClick}>
    {SHOW_IN_FILE_MANAGER}
  </Menu.Item>
);

export const ShowEntryInFileManagerItem = ({ entry }: EntryProps) => {
  const show = useShowEntry();
  return <ShowInFileManagerItem onClick={() => show(entry)} />;
};

export const ShowEntryInFileManagerButton = ({ entry }: EntryProps) => {
  const show = useShowEntry();
  return <IconButton icon={FolderOpenIcon} label={SHOW_IN_FILE_MANAGER} onClick={() => show(entry)} />;
};
