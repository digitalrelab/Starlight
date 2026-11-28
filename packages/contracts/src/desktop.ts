import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

export const PixelSample = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
  rgba: Schema.Uint8Array,
});
export type PixelSample = typeof PixelSample.Type;

export class SampleFailed extends Schema.TaggedError<SampleFailed>()("SampleFailed", {}) {}

export class TrashFailed extends Schema.TaggedError<TrashFailed>()("TrashFailed", {
  message: Schema.String,
}) {}

export class DesktopRpcs extends RpcGroup.make(
  Rpc.make("SamplePixels", {
    payload: { path: Schema.String },
    success: Schema.NullOr(PixelSample),
    error: SampleFailed,
  }),
  Rpc.make("TrashItem", {
    payload: { path: Schema.String },
    error: TrashFailed,
  }),
) {}
