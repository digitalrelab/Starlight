import { Schema } from "effect";
import { Project, ProjectFolder } from "./project.ts";

export const ProjectCandidate = Schema.Struct({
  folder: ProjectFolder,
  project: Schema.NullOr(Project),
  repository: Schema.NullOr(Schema.Struct({ name: Schema.String, onGitHub: Schema.Boolean })),
});
export type ProjectCandidate = typeof ProjectCandidate.Type;
