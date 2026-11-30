import { Schema } from "effect";

export const CliId = Schema.Literals(["gitHub", "cloudflare"]);
export type CliId = typeof CliId.Type;

export const CliStatus = Schema.Union([
  Schema.TaggedStruct("Ready", { account: Schema.String }),
  Schema.TaggedStruct("NeedsNode", { oldest: Schema.Number }),
  Schema.TaggedStruct("NotInstalled", {}),
  Schema.TaggedStruct("SignedOut", {}),
  Schema.TaggedStruct("Failed", { message: Schema.String, canSignIn: Schema.Boolean }),
]);
export type CliStatus = typeof CliStatus.Type;

export const DeviceCode = Schema.Struct({ code: Schema.String, url: Schema.String });
export type DeviceCode = typeof DeviceCode.Type;
