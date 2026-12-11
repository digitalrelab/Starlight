import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { ChatImageType } from "./media-types.ts";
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

export const PagePreview = Schema.Struct({
  height: Schema.Number,
  chatHeight: Schema.Number,
  logs: Schema.Array(Schema.String),
  screenshot: Schema.Struct({ mediaType: ChatImageType, content: Schema.Uint8Array }),
});
export type PagePreview = typeof PagePreview.Type;

export class PagePreviewFailed extends Schema.TaggedError<PagePreviewFailed>()("PagePreviewFailed", {
  message: Schema.String,
}) {}

export class SampleFailed extends Schema.TaggedError<SampleFailed>()("SampleFailed", {}) {}

export class TrashFailed extends Schema.TaggedError<TrashFailed>()("TrashFailed", {
  message: Schema.String,
}) {}

export class DesktopFailed extends Schema.TaggedError<DesktopFailed>()("DesktopFailed", {
  message: Schema.String,
}) {}

const Login = Schema.Redacted(Schema.String);

export const LoginName = Schema.String.check(Schema.isPattern(/^[a-z][a-z0-9-]*$/));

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
  Rpc.make("PreviewPage", {
    payload: { token: FileToken, width: Schema.Number },
    success: PagePreview,
    error: PagePreviewFailed,
  }),
  Rpc.make("TrashItem", {
    payload: { path: Schema.String },
    error: TrashFailed,
  }),
  Rpc.make("ShowBadge", {
    payload: { count: Schema.Number },
  }),
  Rpc.make("OpenLink", {
    payload: { url: Schema.String },
    error: DesktopFailed,
  }),
  Rpc.make("ShowApp"),
  Rpc.make("ReadLogin", {
    payload: { name: LoginName },
    success: Schema.NullOr(Login),
    error: DesktopFailed,
  }),
  Rpc.make("SaveLogin", {
    payload: { name: LoginName, login: Login },
    error: DesktopFailed,
  }),
  Rpc.make("DeleteLogin", {
    payload: { name: LoginName },
    error: DesktopFailed,
  }),
) {}
