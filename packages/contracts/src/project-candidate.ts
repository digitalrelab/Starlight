import { Schema } from "effect";
import { Project, ProjectFolder } from "./project.ts";

export const ProjectCandidate = Schema.Struct({
  folder: ProjectFolder,
  project: Schema.NullOr(Project),
});
export type ProjectCandidate = typeof ProjectCandidate.Type;
