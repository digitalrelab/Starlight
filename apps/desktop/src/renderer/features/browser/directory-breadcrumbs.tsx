import type { Crumb, EntryRef, Project } from "@starlight/client";
import { Breadcrumbs } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { useRef } from "react";
import { directoryKey, toDirectorySearch } from "#renderer/features/navigation/directory-search.ts";
import { dropTargetStyle } from "./moving/marks.ts";
import { useTrailTarget } from "./moving/transfer.ts";

interface Props {
  readonly project: Project;
  readonly trail: ReadonlyArray<Crumb>;
}

interface ItemProps {
  readonly projectId: string;
  readonly directory: EntryRef | null;
  readonly name: string;
  readonly trail: ReadonlyArray<Crumb>;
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
    {[{ ref: null, name: project.name }, ...trail].map(({ ref, name }, depth) => (
      <Item
        key={directoryKey(ref)}
        projectId={project.id}
        directory={ref}
        name={name}
        trail={trail.slice(0, depth)}
      />
    ))}
  </Breadcrumbs.Root>
);
