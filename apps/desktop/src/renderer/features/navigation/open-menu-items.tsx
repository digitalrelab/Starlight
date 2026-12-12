import { ArrowUpRightIcon, FolderIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { type LinkOptions, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

export const GO_TO_FOLDER = "Go to Folder";

interface Props {
  readonly open: LinkOptions | undefined;
  readonly folder?: LinkOptions | undefined;
  readonly children?: ReactNode;
}

export const OpenMenuItems = ({ open, folder, children }: Props) => {
  const navigate = useNavigate();
  if (!open && !folder) return children;
  return (
    <>
      {open ? (
        <Menu.Item icon={ArrowUpRightIcon} onClick={() => void navigate(open)}>
          Open
        </Menu.Item>
      ) : null}
      {folder ? (
        <Menu.Item icon={FolderIcon} onClick={() => void navigate(folder)}>
          {GO_TO_FOLDER}
        </Menu.Item>
      ) : null}
      {children ? (
        <>
          <Menu.Separator />
          {children}
        </>
      ) : null}
    </>
  );
};
