import { FolderOpenIcon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, Menu } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { SHOW_COPY_LABEL, useShowCopy } from "./use-show-copy.ts";

interface Props {
  readonly copyId: string;
}

const useShowCopyAction = (copyId: string) => {
  const { queries } = useStarlight();
  const show = useShowCopy();
  const { data: copy } = useQuery(queries.project(copyId));
  const folder = copy?.mounts[0]?.root;
  return { disabled: !folder, onClick: () => folder && show(folder) };
};

export const ShowCopyButton = ({ copyId }: Props) => (
  <IconButton size="sm" icon={FolderOpenIcon} label={SHOW_COPY_LABEL} {...useShowCopyAction(copyId)} />
);

export const ShowCopyMenuItem = ({ copyId }: Props) => (
  <Menu.Item icon={FolderOpenIcon} {...useShowCopyAction(copyId)}>
    {SHOW_COPY_LABEL}
  </Menu.Item>
);
