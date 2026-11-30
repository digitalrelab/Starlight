import { Schema } from "effect";
import { EntryRef } from "./ids.ts";

const ResultSide = Schema.Struct({ title: Schema.String, detail: Schema.optionalKey(Schema.String) });

export const ResultCheck = Schema.Struct({
  summary: Schema.String,
  command: Schema.String,
  output: Schema.String,
  outcome: Schema.Literals(["passed", "failed", "expectedError"]),
});
export type ResultCheck = typeof ResultCheck.Type;

export const ChatResult = Schema.Struct({
  title: Schema.String,
  summary: Schema.optionalKey(Schema.String),
  page: Schema.optionalKey(EntryRef),
  beforeAfter: Schema.optionalKey(Schema.Struct({ before: ResultSide, now: ResultSide })),
  numbers: Schema.optionalKey(
    Schema.Array(Schema.Struct({ label: Schema.String, value: Schema.Finite, unit: Schema.String })),
  ),
  checks: Schema.Array(ResultCheck),
  notChecked: Schema.Array(Schema.String),
  question: Schema.optionalKey(Schema.Struct({ text: Schema.String, options: Schema.Array(Schema.String) })),
});
export type ChatResult = typeof ChatResult.Type;
