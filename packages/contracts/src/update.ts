import { Schema } from "effect";

export const UpdateStatus = Schema.Literals(["available", "downloading", "ready"]);
export type UpdateStatus = typeof UpdateStatus.Type;

export const UpdateFailure = Schema.Literals(["download", "install"]);
export type UpdateFailure = typeof UpdateFailure.Type;

export const UpdateChanges = Schema.Struct({
  since: Schema.NullOr(Schema.String),
  versions: Schema.Array(Schema.String),
  features: Schema.Array(Schema.String),
  fixes: Schema.Array(Schema.String),
  improvements: Schema.Array(Schema.String),
});
export type UpdateChanges = typeof UpdateChanges.Type;

export const Update = Schema.Struct({
  version: Schema.String,
  changes: Schema.NullOr(UpdateChanges),
  status: UpdateStatus,
  progress: Schema.Number,
  failure: Schema.NullOr(UpdateFailure),
});
export type Update = typeof Update.Type;

export const UpdaterState = Schema.Struct({
  version: Schema.String,
  enabled: Schema.Boolean,
  checking: Schema.Boolean,
  checkFailed: Schema.Boolean,
  update: Schema.NullOr(Update),
});
export type UpdaterState = typeof UpdaterState.Type;
