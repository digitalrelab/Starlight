import { ArrowRight01Icon, FolderAddIcon, Search01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { compareNames, type Project } from "@starlight/client";
import { Button, cn, Icon, Item } from "@starlight/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { matchesText } from "#renderer/features/files/matches-text.ts";
import { ProjectAvatar } from "./project-avatar.tsx";
import { useCreateProject } from "./use-create-project.ts";

const SEARCH_LABEL = "Find a project…";

const rowSize = "min-h-12 py-2";

interface ToolbarProps {
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
}

const Toolbar = ({ query, onQueryChange }: ToolbarProps) => {
  const navigate = useNavigate();
  const createProject = useCreateProject(
    (projectId) => void navigate({ to: "/settings/projects/$projectId", params: { projectId } }),
  );
  return (
    <Item.Root className={rowSize}>
      <label className="flex min-w-0 flex-1 items-center gap-3 self-stretch text-subtlest">
        <Icon icon={Search01Icon} />
        <input
          type="search"
          value={query}
          placeholder={SEARCH_LABEL}
          aria-label={SEARCH_LABEL}
          spellCheck={false}
          onChange={(event) => onQueryChange(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-default outline-none placeholder:text-subtlest [&::-webkit-search-cancel-button]:appearance-none"
        />
      </label>
      <Button
        intent="secondary"
        onClick={createProject.run}
        disabled={createProject.pending}
        className="shrink-0"
      >
        <Icon icon={FolderAddIcon} />
        New Project…
      </Button>
    </Item.Root>
  );
};

const Row = ({ project }: { readonly project: Project }) => (
  <div>
    <Item.Root
      render={<Link to="/settings/projects/$projectId" params={{ projectId: project.id }} />}
      className={cn(
        rowSize,
        "-mx-4 px-4 focus-visible:ring-inset focus-ring highlighted:bg-neutral-subtle-hovered",
      )}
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

const EmptyRow = ({ children }: { readonly children: string }) => (
  <div role="status">
    <Item.Root className={cn(rowSize, "text-subtle")}>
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
  const found = sorted.filter(({ name }) => matchesText(name, query.trim()));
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
