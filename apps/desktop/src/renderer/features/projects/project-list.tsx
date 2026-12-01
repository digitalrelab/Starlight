import { ArrowRight01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { compareNames, type Project } from "@starlight/client";
import { Icon, Item } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { ProjectAvatar } from "./project-avatar.tsx";

const Row = ({ project }: { readonly project: Project }) => (
  <div>
    <Item.Root
      render={<Link to="/settings/projects/$projectId" params={{ projectId: project.id }} />}
      className="-mx-4 min-h-12 px-4 py-2 focus-visible:ring-inset focus-ring highlighted:bg-neutral-subtle-hovered"
    >
      <Item.Main>
        <Item.Media>
          <ProjectAvatar project={project} />
        </Item.Media>
        <Item.Title className="truncate">{project.name}</Item.Title>
      </Item.Main>
      <Icon icon={ArrowRight01Icon} size={14} className="text-subtlest" />
    </Item.Root>
  </div>
);

export const ProjectList = ({ projects }: { readonly projects: ReadonlyArray<Project> }) =>
  projects.length > 0 ? (
    <Item.List>
      {projects
        .toSorted((a, b) => compareNames(a.name, b.name))
        .map((project) => (
          <Row key={project.id} project={project} />
        ))}
    </Item.List>
  ) : (
    <p className="px-4 text-subtle">No projects</p>
  );
