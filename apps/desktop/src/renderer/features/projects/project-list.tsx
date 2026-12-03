import { compareNames, type Project } from "@starlight/client";
import { ChevronRightIcon, FolderPlusIcon, Icon, SearchIcon } from "@starlight/icons";
import { Button, Item, searchField } from "@starlight/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { projectSettingsLink } from "#renderer/features/navigation/project-settings-link.ts";
import { matchesText } from "#renderer/lib/matches-text.ts";
import { ProjectAvatar } from "./project-avatar.tsx";
import { useCreateProject } from "./use-create-project.ts";

const SEARCH_LABEL = "Find a project…";

interface ToolbarProps {
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
}

const Toolbar = ({ query, onQueryChange }: ToolbarProps) => {
  const navigate = useNavigate();
  const createProject = useCreateProject((projectId) => void navigate(projectSettingsLink(projectId)));
  return (
    <Item.Root compact>
      <label className="flex min-w-0 flex-1 items-center gap-3 self-stretch text-subtlest">
        <Icon icon={SearchIcon} />
        <input
          type="search"
          value={query}
          placeholder={SEARCH_LABEL}
          aria-label={SEARCH_LABEL}
          spellCheck={false}
          onChange={(event) => onQueryChange(event.target.value)}
          className={searchField}
        />
      </label>
      <Button
        intent="secondary"
        onClick={createProject.run}
        disabled={createProject.pending}
        className="shrink-0"
      >
        <Icon icon={FolderPlusIcon} />
        New Project…
      </Button>
    </Item.Root>
  );
};

const Row = ({ project }: { readonly project: Project }) => (
  <div>
    <Item.Root
      compact
      render={<Link {...projectSettingsLink(project.id)} />}
      className="-mx-4 px-4 focus-visible:ring-inset focus-ring highlighted:bg-neutral-subtle-hovered"
    >
      <Item.Main>
        <Item.Media>
          <ProjectAvatar project={project} />
        </Item.Media>
        <Item.Title className="truncate">{project.name}</Item.Title>
      </Item.Main>
      <Icon icon={ChevronRightIcon} size={14} className="text-subtlest" />
    </Item.Root>
  </div>
);

const EmptyRow = ({ children }: { readonly children: string }) => (
  <div role="status">
    <Item.Root compact className="text-subtle">
      <Item.Main>
        <Item.Media className="size-4" />
        <Item.Title>{children}</Item.Title>
      </Item.Main>
    </Item.Root>
  </div>
);

export const ProjectList = ({ projects }: { readonly projects: ReadonlyArray<Project> }) => {
  const [query, setQuery] = useState("");
  const sorted = projects.toSorted((a, b) => compareNames(a.name, b.name));
  const text = query.trim();
  const found = sorted.filter(({ name }) => matchesText(name, text));
  return (
    <Item.List>
      <Toolbar query={query} onQueryChange={setQuery} />
      {found.map((project) => (
        <Row key={project.id} project={project} />
      ))}
      {found.length === 0 ? (
        <EmptyRow>{projects.length === 0 ? "No projects" : "No matches"}</EmptyRow>
      ) : null}
    </Item.List>
  );
};
