import type { ReactNode } from "react";
import { groupLabel } from "./group-label.ts";
import { type NavMenu, NavMenuButton } from "./nav-menu.tsx";

interface HeadingProps {
  readonly title: string;
  readonly count?: number | undefined;
  readonly menu?: NavMenu | undefined;
}

export const NavHeading = ({ title, count, menu }: HeadingProps) => (
  <div className="group/nav flex h-control items-center justify-between pr-1 pl-2">
    <h2 className={groupLabel}>
      {title}
      {count === undefined ? null : <span className="text-subtlest tabular-nums"> {count}</span>}
    </h2>
    {menu ? <NavMenuButton menu={menu} /> : null}
  </div>
);

interface SectionProps {
  readonly title: string;
  readonly children: ReactNode;
}

export const NavSection = ({ title, children }: SectionProps) => (
  <section className="flex flex-col gap-px">
    <NavHeading title={title} />
    {children}
  </section>
);
