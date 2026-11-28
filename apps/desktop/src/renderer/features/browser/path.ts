import type { Crumb, EntryRef, Project } from "@starlight/client";

export interface Place {
  readonly directory: EntryRef | null;
  readonly trail: ReadonlyArray<Crumb>;
}

export interface PathStep extends Place {
  readonly name: string;
}

export const pathOf = ({ name, mounts }: Project, trail: ReadonlyArray<Crumb>): ReadonlyArray<PathStep> => {
  const folders = trail.map((crumb, depth): PathStep => ({
    directory: crumb.ref,
    name: crumb.name,
    trail: trail.slice(0, depth + 1),
  }));
  const [root, ...below] = folders;
  return root && mounts.length === 1
    ? [{ ...root, name }, ...below]
    : [{ directory: null, name, trail: [] }, ...folders];
};
