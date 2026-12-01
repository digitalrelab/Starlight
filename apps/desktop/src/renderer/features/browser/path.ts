import type { Crumb, EntryRef, Project } from "@starlight/client";

export interface Place {
  readonly directory: EntryRef | null;
  readonly trail: ReadonlyArray<Crumb>;
}

export interface PathStep extends Place {
  readonly name: string;
}

export const pathOf = (project: Project, trail: ReadonlyArray<Crumb>): ReadonlyArray<PathStep> =>
  trail.length === 0
    ? [{ directory: null, name: project.name, trail }]
    : trail.map(({ ref, name }, depth) => ({ directory: ref, name, trail: trail.slice(0, depth + 1) }));
