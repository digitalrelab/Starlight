import { ArrowLeft01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, NavItem, NavSection } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ProjectAvatar } from "#renderer/features/projects/project-avatar.tsx";
import { Sidebar } from "#renderer/features/shell/sidebar.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { SETTINGS_SECTIONS } from "./settings-pages.ts";

const ProjectsSection = () => {
  const { queries } = useStarlight();
  const { data: projects } = useSuspenseQuery(queries.projects());
  if (projects.length === 0) return null;
  return (
    <NavSection title="Projects">
      {projects.map((project) => (
        <NavItem
          key={project.id}
          icon={<ProjectAvatar project={project} />}
          render={<Link to="/settings/projects/$projectId" params={{ projectId: project.id }} />}
        >
          {project.name}
        </NavItem>
      ))}
    </NavSection>
  );
};

export const SettingsSidebar = () => (
  <Sidebar footer={<IconButton icon={ArrowLeft01Icon} label="Back to app" render={<Link to="/" />} />}>
    <NavItem icon={ArrowLeft01Icon} render={<Link to="/" />}>
      Back to app
    </NavItem>
    {SETTINGS_SECTIONS.map(({ title, pages }) => (
      <NavSection key={title} title={title}>
        {pages.map(({ label, icon, link }) => (
          <NavItem key={label} icon={icon} render={<Link {...link} />}>
            {label}
          </NavItem>
        ))}
      </NavSection>
    ))}
    <ProjectsSection />
  </Sidebar>
);
