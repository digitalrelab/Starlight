import { type Crumb, type EntryRef, hasOneFolder, type Project } from "@starlight/client";

export interface Place {
  readonly directory: EntryRef | null;
  readonly trail: ReadonlyArray<Crumb>;
}

export interface PathStep extends Place {
  readonly name: string;
}

export const pathOf = (project: Project, trail: ReadonlyArray<Crumb>): ReadonlyArray<PathStep> => {
  const folders = trail.map((crumb, depth): PathStep => ({
    directory: crumb.ref,
    name: crumb.name,
    trail: trail.slice(0, depth + 1),
  }));
  return folders.length > 0 && hasOneFolder(project)
    ? folders
    : [{ directory: null, name: project.name, trail: [] }, ...folders];
};
