import { FolderOpenIcon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, Menu } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { useShowCopy } from "./use-show-copy.ts";

const LABEL = "Show in Finder";

interface Props {
  readonly copyId: string;
}

const useShowAction = (copyId: string) => {
  const { queries } = useStarlight();
  const show = useShowCopy();
  const { data: copy } = useQuery(queries.project(copyId));
  const folder = copy?.mounts[0]?.root;
  return {
    disabled: !folder,
    onClick: () => {
      if (folder) show(folder);
    },
  };
};

export const ShowCopyButton = ({ copyId }: Props) => (
  <IconButton size="sm" icon={FolderOpenIcon} label={LABEL} {...useShowAction(copyId)} />
);

export const ShowCopyMenuItem = ({ copyId }: Props) => (
  <Menu.Item icon={FolderOpenIcon} {...useShowAction(copyId)}>
    {LABEL}
  </Menu.Item>
);
