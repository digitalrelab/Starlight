import { Schema } from "effect";
import { Project, ProjectFolder } from "./project.ts";
import { RepositoryHead } from "./repository.ts";

export const CandidateRepository = Schema.Struct({
  name: Schema.String,
  onGitHub: Schema.NullOr(Schema.Boolean),
  partial: Schema.Boolean,
  head: Schema.NullOr(RepositoryHead),
});
export type CandidateRepository = typeof CandidateRepository.Type;

export const ProjectCandidate = Schema.Struct({
  folder: ProjectFolder,
  project: Schema.NullOr(Project),
  repository: Schema.NullOr(CandidateRepository),
});
export type ProjectCandidate = typeof ProjectCandidate.Type;
