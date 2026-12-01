import { Schema } from "effect";

export const StarchiveEnvironment = Schema.Literals(["staging", "production"]);
export type StarchiveEnvironment = typeof StarchiveEnvironment.Type;

export const StarchiveStatus = Schema.Union([
  Schema.TaggedStruct("Ready", { account: Schema.String }),
  Schema.TaggedStruct("SignedOut", {}),
  Schema.TaggedStruct("Failed", { message: Schema.String, canSignIn: Schema.Boolean }),
]);
export type StarchiveStatus = typeof StarchiveStatus.Type;
