import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { Dimensions, FileToken } from "./media.ts";

export const PixelSample = Schema.Struct({
  width: Schema.Number,
  height: Schema.Number,
  rgba: Schema.Uint8Array,
});
export type PixelSample = typeof PixelSample.Type;

export const Rendition = Schema.Struct({
  mediaType: Schema.String,
  content: Schema.Uint8Array,
});
export type Rendition = typeof Rendition.Type;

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
  Rpc.make("MeasurePdf", {
    payload: { path: Schema.String },
    success: Schema.NullOr(Dimensions),
  }),
  Rpc.make("ReadRendition", {
    payload: { token: FileToken, size: Schema.Number },
    success: Schema.NullOr(Rendition),
  }),
  Rpc.make("TrashItem", {
    payload: { path: Schema.String },
    error: TrashFailed,
  }),
  Rpc.make("ShowBadge", {
    payload: { count: Schema.Number },
  }),
) {}
