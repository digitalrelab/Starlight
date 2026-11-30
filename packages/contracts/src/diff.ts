import { Schema } from "effect";

export const Hunk = Schema.Array(Schema.String);
export type Hunk = typeof Hunk.Type;

export const LineTotals = Schema.Struct({ added: Schema.Number, removed: Schema.Number });
export type LineTotals = typeof LineTotals.Type;

export const sumLineTotals = (all: ReadonlyArray<LineTotals>): LineTotals => ({
  added: all.reduce((total, { added }) => total + added, 0),
  removed: all.reduce((total, { removed }) => total + removed, 0),
});

export const NumberedHunk = Schema.Struct({
  start: Schema.Struct({ before: Schema.Number, after: Schema.Number }),
  lines: Hunk,
});
export type NumberedHunk = typeof NumberedHunk.Type;

export const FileDiff = Schema.NullOr(Schema.Array(NumberedHunk));
export type FileDiff = typeof FileDiff.Type;
