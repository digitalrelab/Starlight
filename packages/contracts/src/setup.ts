import { Schema } from "effect";

export const DeviceCode = Schema.Struct({ code: Schema.String, url: Schema.String });
export type DeviceCode = typeof DeviceCode.Type;

export class SetupFailed extends Schema.TaggedError<SetupFailed>()("SetupFailed", {
  reason: Schema.String,
}) {
  override get message() {
    return this.reason;
  }
}
