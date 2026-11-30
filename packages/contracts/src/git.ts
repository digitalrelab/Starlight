import { Schema } from "effect";

export const GitStatus = Schema.Union([
  Schema.TaggedStruct("Ready", {
    version: Schema.String,
    author: Schema.NullOr(Schema.Struct({ name: Schema.String, email: Schema.String })),
  }),
  Schema.TaggedStruct("NotInstalled", {}),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type GitStatus = typeof GitStatus.Type;
