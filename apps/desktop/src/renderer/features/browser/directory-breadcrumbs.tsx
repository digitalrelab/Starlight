import type { Crumb, EntryRef, Project } from "@starlight/client";
import { Breadcrumbs } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { useRef } from "react";
import { directoryKey, toDirectorySearch } from "./directory-search.ts";
import { dropTargetStyle, useDropTarget } from "./moving/transfer.ts";

interface Props {
  readonly project: Project;
  readonly trail: ReadonlyArray<Crumb>;
}

interface ItemProps {
  readonly projectId: string;
  readonly directory: EntryRef | null;
  readonly name: string;
}

const Item = ({ projectId, directory, name }: ItemProps) => {
  const ref = useRef<HTMLAnchorElement>(null);
  useDropTarget(ref, directory && { folder: { ref: directory, name }, within: [] });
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
          draggable={false}
        />
      }
    >
      {name}
    </Breadcrumbs.Item>
  );
};

export const DirectoryBreadcrumbs = ({ project, trail }: Props) => (
  <Breadcrumbs.Root>
    {[{ ref: null, name: project.name }, ...trail].map(({ ref, name }) => (
      <Item key={directoryKey(ref)} projectId={project.id} directory={ref} name={name} />
    ))}
  </Breadcrumbs.Root>
);
