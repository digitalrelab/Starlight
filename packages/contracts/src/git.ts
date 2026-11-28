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

export const GitHubStatus = Schema.Union([
  Schema.TaggedStruct("Ready", { account: Schema.String }),
  Schema.TaggedStruct("NotInstalled", {}),
  Schema.TaggedStruct("SignedOut", {}),
  Schema.TaggedStruct("Failed", { message: Schema.String }),
]);
export type GitHubStatus = typeof GitHubStatus.Type;

export const GitHubDeviceCode = Schema.Struct({ code: Schema.String, url: Schema.String });
export type GitHubDeviceCode = typeof GitHubDeviceCode.Type;

export class GitSetupFailed extends Schema.TaggedError<GitSetupFailed>()("GitSetupFailed", {
  reason: Schema.String,
}) {
  override get message() {
    return this.reason;
  }
}
