import { Schema } from "effect";
import { EntryRef } from "./ids.ts";

export const ResultIcon = Schema.Literals([
  "page",
  "file",
  "folder",
  "picture",
  "message",
  "email",
  "text",
  "list",
  "search",
  "button",
  "phone",
  "person",
  "time",
  "calendar",
  "money",
  "cart",
  "settings",
  "design",
  "fast",
  "save",
  "download",
  "lock",
  "problem",
  "nothing",
]);
export type ResultIcon = typeof ResultIcon.Type;

export const ResultScene = Schema.Struct({
  icon: Schema.optionalKey(ResultIcon),
  title: Schema.String,
  detail: Schema.optionalKey(Schema.String),
});
export type ResultScene = typeof ResultScene.Type;

export const ResultCheck = Schema.Struct({
  summary: Schema.String,
  explanation: Schema.optionalKey(Schema.String),
  command: Schema.String,
  output: Schema.String,
  outcome: Schema.Literals(["passed", "failed", "expectedError"]),
});
export type ResultCheck = typeof ResultCheck.Type;

export const ChatResult = Schema.Struct({
  title: Schema.String,
  summary: Schema.optionalKey(Schema.String),
  page: Schema.optionalKey(EntryRef),
  picture: Schema.optionalKey(Schema.Struct({ ref: EntryRef, description: Schema.String })),
  beforeAfter: Schema.optionalKey(Schema.Struct({ before: ResultScene, now: ResultScene })),
  steps: Schema.optionalKey(Schema.Array(ResultScene)),
  numbers: Schema.optionalKey(
    Schema.Array(Schema.Struct({ label: Schema.String, value: Schema.Finite, unit: Schema.String })),
  ),
  checks: Schema.Array(ResultCheck),
  notChecked: Schema.Array(Schema.String),
  question: Schema.optionalKey(Schema.Struct({ text: Schema.String, options: Schema.Array(Schema.String) })),
});
export type ChatResult = typeof ChatResult.Type;
