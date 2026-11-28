import type { Crumb, EntryRef, Project } from "@starlight/client";

export interface Place {
  readonly directory: EntryRef | null;
  readonly trail: ReadonlyArray<Crumb>;
}

export interface PathStep extends Place {
  readonly name: string;
}

export const hasOneFolder = ({ mounts }: Project) => mounts.length === 1;

export const pathOf = (project: Project, trail: ReadonlyArray<Crumb>): ReadonlyArray<PathStep> => {
  const { name } = project;
  const folders = trail.map((crumb, depth): PathStep => ({
    directory: crumb.ref,
    name: crumb.name,
    trail: trail.slice(0, depth + 1),
  }));
  const [root, ...below] = folders;
  return root && hasOneFolder(project)
    ? [{ ...root, name }, ...below]
    : [{ directory: null, name, trail: [] }, ...folders];
};
