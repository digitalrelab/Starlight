import { MoreHorizontalIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { ReactNode } from "react";
import { IconButton } from "./icon-button.tsx";
import { Menu } from "./menu.tsx";

export interface NavMenu {
  readonly label: string;
  readonly items: ReactNode;
}

export const NavMenuButton = ({ label, items }: NavMenu) => (
  <Menu.Root>
    <Menu.Trigger render={<IconButton icon={MoreHorizontalIcon} label={label} size="sm" />} />
    <Menu.Popup>{items}</Menu.Popup>
  </Menu.Root>
);
