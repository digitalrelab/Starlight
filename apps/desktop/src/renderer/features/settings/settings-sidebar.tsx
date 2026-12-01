import { NavItem, NavSection } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { BackToAppButton, BackToAppNavItem } from "#renderer/features/shell/back-to-app.tsx";
import { Sidebar } from "#renderer/features/shell/sidebar.tsx";
import { SETTINGS_SECTIONS } from "./settings-pages.ts";

export const SettingsSidebar = () => (
  <Sidebar footer={<BackToAppButton />}>
    <BackToAppNavItem />
    {SETTINGS_SECTIONS.map(({ title, pages }) => (
      <NavSection key={title} title={title}>
        {pages.map(({ label, icon, link }) => (
          <NavItem key={label} icon={icon} render={<Link {...link} />}>
            {label}
          </NavItem>
        ))}
      </NavSection>
    ))}
  </Sidebar>
);
