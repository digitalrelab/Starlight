import type { Crumb, Project } from "@starlight/client";
import { Breadcrumbs } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { useRef } from "react";
import { directoryKey, toDirectorySearch } from "./directory-search.ts";
import { dropTargetStyle } from "./moving/marks.ts";
import { useTrailTarget } from "./moving/transfer.ts";
import { type PathStep, pathOf } from "./path.ts";

interface Props {
  readonly project: Project;
  readonly trail: ReadonlyArray<Crumb>;
}

interface ItemProps extends PathStep {
  readonly projectId: string;
}

const Item = ({ projectId, directory, name, trail }: ItemProps) => {
  const ref = useRef<HTMLAnchorElement>(null);
  useTrailTarget(ref, trail);
  return (
    <Breadcrumbs.Item
      className={dropTargetStyle}
      render={
        <Link
          ref={ref}
          to="/p/$projectId"
          params={{ projectId }}
          search={toDirectorySearch(directory)}
          activeOptions={{ exact: true }}
        />
      }
    >
      {name}
    </Breadcrumbs.Item>
  );
};

export const DirectoryBreadcrumbs = ({ project, trail }: Props) => (
  <Breadcrumbs.Root>
    {pathOf(project, trail).map((step) => (
      <Item key={directoryKey(step.directory)} projectId={project.id} {...step} />
    ))}
  </Breadcrumbs.Root>
);
