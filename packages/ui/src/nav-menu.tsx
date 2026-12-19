import { cn } from "cn";
import type { ReactNode } from "react";
import { ActionsMenu } from "./actions-menu.tsx";

export interface NavMenu {
  readonly label: string;
  readonly items: ReactNode;
}

interface Props {
  readonly menu: NavMenu;
  readonly className?: string;
}

export const NavMenuButton = ({ menu, className }: Props) => (
  <div className={cn("flex items-center opacity-0 nav-active:opacity-100", className)}>
    <ActionsMenu label={menu.label} size="sm">
      {menu.items}
    </ActionsMenu>
  </div>
);
