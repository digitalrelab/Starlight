import { Schema } from "effect";
import { EntryKind } from "./entry.ts";
import { EntryRef } from "./ids.ts";
import { EntryLocation } from "./location.ts";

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
  target: Schema.NullOr(Schema.Struct({ ref: EntryRef, kind: EntryKind, location: EntryLocation })),
});
export type RepositoryChange = typeof RepositoryChange.Type;

export const RepositoryStatus = Schema.Union([
  Schema.TaggedStruct("Untrusted", {}),
  Schema.TaggedStruct("Checking", {}),
  Schema.TaggedStruct("Checked", { total: Schema.Number, changes: Schema.Array(RepositoryChange) }),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type RepositoryStatus = typeof RepositoryStatus.Type;

export const TrustedRepository = Schema.Struct({
  id: RepositoryId,
  name: Schema.String,
  root: EntryRef,
});
export type TrustedRepository = typeof TrustedRepository.Type;

export const KnownRepository = Schema.Struct({
  ...TrustedRepository.fields,
  trusted: Schema.Boolean,
});
export type KnownRepository = typeof KnownRepository.Type;

export const RepositoryOption = Schema.Struct({
  ...KnownRepository.fields,
  folder: EntryRef,
});
export type RepositoryOption = typeof RepositoryOption.Type;

export const Repository = Schema.Struct({
  ...TrustedRepository.fields,
  head: Schema.NullOr(RepositoryHead),
  limitedTo: Schema.NullOr(Schema.String),
  status: RepositoryStatus,
});
export type Repository = typeof Repository.Type;
