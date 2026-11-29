import { Schema } from "effect";
import { GitSetting, RepositoryId } from "./repository.ts";

export const WorktreeBase = Schema.String.check(Schema.isPattern(/^refs\/(?:heads|remotes)\/./));

export const WorktreeOptions = Schema.Union([
  Schema.TaggedStruct("Unavailable", {}),
  Schema.TaggedStruct("Blocked", {
    repository: Schema.Struct({ id: RepositoryId, name: Schema.String }),
    settings: Schema.Array(GitSetting),
  }),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
  Schema.TaggedStruct("Ready", {
    bases: Schema.Array(WorktreeBase),
    recommended: WorktreeBase,
    uncommitted: Schema.Number,
  }),
]);
export type WorktreeOptions = typeof WorktreeOptions.Type;

export class WorktreeFailed extends Schema.TaggedError<WorktreeFailed>()("WorktreeFailed", {
  reason: Schema.String,
}) {
  override get message() {
    return this.reason;
  }
}
