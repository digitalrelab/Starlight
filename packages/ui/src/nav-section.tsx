import type { ReactNode } from "react";
import { type NavMenu, NavMenuButton } from "./nav-menu.tsx";

interface Props {
  readonly title: string;
  readonly menu?: NavMenu | undefined;
  readonly children: ReactNode;
}

export const NavSection = ({ title, menu, children }: Props) => (
  <section className="flex flex-col gap-px">
    <div className="group/nav-heading flex h-control items-center justify-between pr-1 pl-2">
      <h2 className="text-xs font-medium text-subtle">{title}</h2>
      {menu ? (
        <div className="flex opacity-0 group-focus-within/nav-heading:opacity-100 group-hover/nav-heading:opacity-100 group-engaged/nav-heading:opacity-100">
          <NavMenuButton {...menu} />
        </div>
      ) : null}
    </div>
    {children}
  </section>
);
