import { Schema } from "effect";
import { AvatarColor, AvatarSymbol } from "./avatar.ts";

export const StarchiveEnvironment = Schema.Literals(["staging", "production"]);
export type StarchiveEnvironment = typeof StarchiveEnvironment.Type;

export const StarchiveAccount = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  image: Schema.NullOr(Schema.String),
  symbol: Schema.NullOr(AvatarSymbol),
  color: Schema.NullOr(AvatarColor),
});
export type StarchiveAccount = typeof StarchiveAccount.Type;

export const StarchiveStatus = Schema.Union([
  Schema.TaggedStruct("Ready", { account: StarchiveAccount }),
  Schema.TaggedStruct("SignedOut", {}),
  Schema.TaggedStruct("Failed", { message: Schema.String, canSignIn: Schema.Boolean }),
]);
export type StarchiveStatus = typeof StarchiveStatus.Type;
