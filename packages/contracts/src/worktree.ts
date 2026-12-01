import { Schema } from "effect";
import { EntryRef, ProjectId } from "./ids.ts";

export const WorktreeBase = Schema.String.check(Schema.isPattern(/^refs\/(?:heads|remotes)\/./));

export const isRemoteBase = (base: string) => base.startsWith("refs/remotes/");

export const baseName = (base: string) => base.replace(/^refs\/(?:heads|remotes)\//, "");

export const BRANCH_PREFIX = "starlight/";

export const shortBranchName = (branch: string) =>
  branch.startsWith(BRANCH_PREFIX) ? branch.slice(BRANCH_PREFIX.length) : branch;

export const WorktreeOptions = Schema.Union([
  Schema.TaggedStruct("Unavailable", {}),
  Schema.TaggedStruct("Blocked", {}),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
  Schema.TaggedStruct("Ready", {
    bases: Schema.Array(WorktreeBase),
    recommended: WorktreeBase,
    uncommitted: Schema.Number,
  }),
]);
export type WorktreeOptions = typeof WorktreeOptions.Type;

export const WorktreeFolder = Schema.Struct({
  ref: EntryRef,
  name: Schema.String,
  copyId: Schema.NullOr(ProjectId),
  branch: Schema.NullOr(Schema.String),
});
export type WorktreeFolder = typeof WorktreeFolder.Type;
