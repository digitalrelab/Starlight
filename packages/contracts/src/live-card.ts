import { Schema } from "effect";

export const ChecksStatus = Schema.Literals([
  "waiting",
  "running",
  "blocked",
  "passed",
  "failed",
  "cancelled",
]);
export type ChecksStatus = typeof ChecksStatus.Type;

export const Checks = Schema.TaggedStruct("Checks", {
  title: Schema.String,
  url: Schema.String,
  repository: Schema.String,
  commit: Schema.String,
  status: ChecksStatus,
  total: Schema.Int,
  finished: Schema.Int,
  failed: Schema.Array(Schema.String),
});
export type Checks = typeof Checks.Type;

export const LiveCardContent = Schema.Union([Checks]);
export type LiveCardContent = typeof LiveCardContent.Type;

export const LiveCard = Schema.Struct({
  id: Schema.String,
  content: LiveCardContent,
  problem: Schema.NullOr(Schema.String),
});
export type LiveCard = typeof LiveCard.Type;
