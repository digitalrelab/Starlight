import {
  DesktopRpcs,
  type Dimensions,
  type FileToken,
  type PagePreview,
  PagePreviewFailed,
  type PixelSample,
  type Rendition,
  SampleFailed,
  TrashFailed,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option } from "effect";
import { RpcClient } from "effect/rpc";
import { layerMainPort, type MainPortLike } from "#rpc/transport.ts";

export class Desktop extends Context.Service<
  Desktop,
  {
    readonly sample: (path: string) => Effect.Effect<Option.Option<PixelSample>, SampleFailed>;
    readonly measurePdf: (path: string) => Effect.Effect<Option.Option<Dimensions>>;
    readonly rendition: (token: FileToken, size: number) => Effect.Effect<Option.Option<Rendition>>;
    readonly previewPage: (token: FileToken, width: number) => Effect.Effect<PagePreview, PagePreviewFailed>;
    readonly trash: (path: string) => Effect.Effect<void, TrashFailed>;
    readonly showBadge: (count: number) => Effect.Effect<void>;
  }
>()("@starlight/host/Desktop") {}

export const DesktopLive = (port: () => Promise<MainPortLike>) =>
  Layer.effect(Desktop)(
    Effect.map(RpcClient.make(DesktopRpcs), (client) =>
      Desktop.of({
        sample: (path) =>
          client.SamplePixels({ path }).pipe(
            Effect.map(Option.fromNullishOr),
            Effect.mapError(() => new SampleFailed()),
          ),
        measurePdf: (path) =>
          client.MeasurePdf({ path }).pipe(
            Effect.map(Option.fromNullishOr),
            Effect.orElseSucceed(() => Option.none()),
          ),
        rendition: (token, size) =>
          client.ReadRendition({ token, size }).pipe(
            Effect.map(Option.fromNullishOr),
            Effect.orElseSucceed(() => Option.none()),
          ),
        previewPage: (token, width) =>
          client
            .PreviewPage({ token, width })
            .pipe(Effect.mapError(({ message }) => new PagePreviewFailed({ message }))),
        trash: (path) =>
          client.TrashItem({ path }).pipe(Effect.mapError(({ message }) => new TrashFailed({ message }))),
        showBadge: (count) => Effect.orDie(client.ShowBadge({ count })),
      }),
    ),
  ).pipe(Layer.provide(layerMainPort(port)));
