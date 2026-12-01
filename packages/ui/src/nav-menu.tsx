import { cn } from "cn";
import type { ReactNode } from "react";
import { ActionsMenu } from "./actions-menu.tsx";

export interface NavMenu {
  readonly label: string;
  readonly items: ReactNode;
}

interface Props {
  readonly menu: NavMenu;
  readonly action?: ReactNode;
  readonly className?: string;
}

export const NavMenuButton = ({ menu, action, className }: Props) => (
  <div
    className={cn(
      "flex items-center opacity-0 group-has-focus-visible/nav:opacity-100 group-hover/nav:opacity-100 group-engaged/nav:opacity-100",
      className,
    )}
  >
    {action}
    <ActionsMenu label={menu.label} size="sm">
      {menu.items}
    </ActionsMenu>
  </div>
);
