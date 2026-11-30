import { Schema } from "effect";
import { Hunk } from "./hunk.ts";
import { EntryRef } from "./ids.ts";

export const RepositoryId = Schema.String.pipe(Schema.brand("RepositoryId"));
export type RepositoryId = typeof RepositoryId.Type;

export const RepositoryHead = Schema.Union([
  Schema.TaggedStruct("Branch", { name: Schema.String }),
  Schema.TaggedStruct("Commit", { id: Schema.String }),
]);
export type RepositoryHead = typeof RepositoryHead.Type;

export const ChangeType = Schema.Literals(["added", "modified", "deleted", "conflicted"]);
export type ChangeType = typeof ChangeType.Type;

export const RepositoryChange = Schema.Struct({
  path: Schema.String,
  type: ChangeType,
  isFolder: Schema.Boolean,
});
export type RepositoryChange = typeof RepositoryChange.Type;

export const ChangeContents = Schema.Union([
  Schema.TaggedStruct("Lines", { hunks: Schema.Array(Hunk) }),
  Schema.TaggedStruct("Folder", {}),
  Schema.TaggedStruct("Binary", {}),
  Schema.TaggedStruct("TooLarge", {}),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type ChangeContents = typeof ChangeContents.Type;

export const ChangeDetails = Schema.Struct({ ref: EntryRef, contents: ChangeContents });
export type ChangeDetails = typeof ChangeDetails.Type;

export const GitSetting = Schema.Struct({ key: Schema.String, value: Schema.String });
export type GitSetting = typeof GitSetting.Type;

export const RepositoryStatus = Schema.Union([
  Schema.TaggedStruct("Blocked", { settings: Schema.Array(GitSetting) }),
  Schema.TaggedStruct("Checking", {}),
  Schema.TaggedStruct("Checked", { total: Schema.Number, conflicts: Schema.Number }),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type RepositoryStatus = typeof RepositoryStatus.Type;

export const ProjectRepository = Schema.Struct({
  id: RepositoryId,
  name: Schema.String,
  folder: EntryRef,
});
export type ProjectRepository = typeof ProjectRepository.Type;

export const Repository = Schema.Struct({
  id: RepositoryId,
  name: Schema.String,
  head: Schema.NullOr(RepositoryHead),
  limitedTo: Schema.NullOr(Schema.String),
  hasAllowedSettings: Schema.Boolean,
  status: RepositoryStatus,
});
export type Repository = typeof Repository.Type;
