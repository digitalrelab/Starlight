import { Schema } from "effect";

export const CloudflareStatus = Schema.Union([
  Schema.TaggedStruct("Ready", { account: Schema.String }),
  Schema.TaggedStruct("NeedsNode", {}),
  Schema.TaggedStruct("NotInstalled", {}),
  Schema.TaggedStruct("SignedOut", {}),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type CloudflareStatus = typeof CloudflareStatus.Type;
