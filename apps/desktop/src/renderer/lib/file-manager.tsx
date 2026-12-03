import type { EntryRef } from "@starlight/client";
import { FolderOpenIcon } from "@starlight/icons";
import { IconButton, Menu } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import type { ComponentProps } from "react";
import { fileManagerName } from "./bridge.ts";
import { useStarlight } from "./context.ts";

export const SHOW_IN_FILE_MANAGER = `Show in ${fileManagerName}`;

const ITEM_FAILURE = `Couldn’t show the item in ${fileManagerName}`;

export const useShowInFileManager = (failure = ITEM_FAILURE) => {
  const { mutations } = useStarlight();
  return useMutation({ ...mutations.showInFileManager(), meta: { failure } }).mutate;
};

interface ShowProps {
  readonly onClick: () => void;
}

export const ShowInFileManagerItem = ({ onClick }: ShowProps) => (
  <Menu.Item icon={FolderOpenIcon} onClick={onClick}>
    {SHOW_IN_FILE_MANAGER}
  </Menu.Item>
);

export const ShowInFileManagerButton = (
  props: ShowProps & Pick<ComponentProps<typeof IconButton>, "size">,
) => <IconButton icon={FolderOpenIcon} label={SHOW_IN_FILE_MANAGER} {...props} />;

export const ShowEntryInFileManagerItem = ({ entry }: { readonly entry: EntryRef }) => {
  const show = useShowInFileManager();
  return <ShowInFileManagerItem onClick={() => show(entry)} />;
};
