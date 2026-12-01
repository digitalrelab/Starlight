import { compareNames, type Project } from "@starlight/client";
import { Input, Item, rankMatches } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ProjectAvatar } from "./project-avatar.tsx";

const SEARCH_LABEL = "Find a project…";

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
    </Item.Root>
  </div>
);

const Empty = ({ children }: { readonly children: string }) => (
  <p role="status" className="px-4 py-3 text-subtle">
    {children}
  </p>
);

export const ProjectList = ({ projects }: { readonly projects: ReadonlyArray<Project> }) => {
  const [query, setQuery] = useState("");
  if (projects.length === 0) return <Empty>No projects</Empty>;

  const sorted = projects.toSorted((a, b) => compareNames(a.name, b.name));
  const found = rankMatches(sorted, query.trim(), { keys: ["name"], matchAt: "anywhere" });
  return (
    <div className="flex flex-col gap-3">
      <Input
        aria-label={SEARCH_LABEL}
        placeholder={SEARCH_LABEL}
        spellCheck={false}
        value={query}
        onValueChange={setQuery}
      />
      {found.length > 0 ? (
        <Item.List>
          {found.map((project) => (
            <Row key={project.id} project={project} />
          ))}
        </Item.List>
      ) : (
        <Empty>No matches</Empty>
      )}
    </div>
  );
};
