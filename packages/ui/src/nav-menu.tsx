import { MoreHorizontalIcon } from "@hugeicons-pro/core-stroke-rounded";
import { cn } from "cn";
import type { ReactNode } from "react";
import { IconButton } from "./icon-button.tsx";
import { Menu } from "./menu.tsx";

export interface NavMenu {
  readonly label: string;
  readonly items: ReactNode;
}

interface Props {
  readonly menu: NavMenu;
  readonly className?: string;
}

export const NavMenuButton = ({ menu, className }: Props) => (
  <div
    className={cn(
      "flex items-center opacity-0 group-has-focus-visible/nav:opacity-100 group-hover/nav:opacity-100 group-engaged/nav:opacity-100",
      className,
    )}
  >
    <Menu.Root>
      <Menu.Trigger render={<IconButton icon={MoreHorizontalIcon} label={menu.label} size="sm" />} />
      <Menu.Popup>{menu.items}</Menu.Popup>
    </Menu.Root>
  </div>
);
