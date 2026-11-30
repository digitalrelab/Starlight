import { Schema } from "effect";
import { LineTotals } from "./diff.ts";
import { EntryRef } from "./ids.ts";

export const ObjectId = Schema.String.check(Schema.isPattern(/^[0-9a-f]{40,64}$/));

export const ComparisonBase = Schema.Union([
  Schema.TaggedStruct("Branch", { name: Schema.String }),
  Schema.TaggedStruct("PullRequest", { number: Schema.Number }),
  Schema.TaggedStruct("Start", {}),
  Schema.TaggedStruct("Head", {}),
]);
export type ComparisonBase = typeof ComparisonBase.Type;

export const ComparedFile = Schema.Struct({
  ref: EntryRef,
  path: Schema.String,
  type: Schema.Literals(["added", "modified", "deleted"]),
  lineTotals: Schema.NullOr(LineTotals),
  version: Schema.String,
});
export type ComparedFile = typeof ComparedFile.Type;

export const ReadyComparison = Schema.TaggedStruct("Ready", {
  base: ComparisonBase,
  from: ObjectId,
  files: Schema.Array(ComparedFile),
  total: Schema.Number,
  lineTotals: LineTotals,
  partial: Schema.Boolean,
});
export type ReadyComparison = typeof ReadyComparison.Type;

export const Comparison = Schema.Union([
  ReadyComparison,
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type Comparison = typeof Comparison.Type;

export class ComparisonFailed extends Schema.TaggedError<ComparisonFailed>()("ComparisonFailed", {
  reason: Schema.String,
}) {
  override get message() {
    return this.reason;
  }
}
