import {
  DesktopFailed,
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
import { Context, Effect, Layer, Option, type Redacted } from "effect";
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
    readonly openLink: (url: string) => Effect.Effect<void, DesktopFailed>;
    readonly showApp: Effect.Effect<void>;
    readonly readLogin: (name: string) => Effect.Effect<Option.Option<Redacted.Redacted>, DesktopFailed>;
    readonly saveLogin: (name: string, login: Redacted.Redacted) => Effect.Effect<void, DesktopFailed>;
    readonly deleteLogin: (name: string) => Effect.Effect<void, DesktopFailed>;
  }
>()("@starlight/host/Desktop") {}

const asDesktopFailed = ({ message }: { readonly message: string }) => new DesktopFailed({ message });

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
        openLink: (url) => Effect.mapError(client.OpenLink({ url }), asDesktopFailed),
        showApp: Effect.orDie(client.ShowApp()),
        readLogin: (name) =>
          client.ReadLogin({ name }).pipe(Effect.map(Option.fromNullishOr), Effect.mapError(asDesktopFailed)),
        saveLogin: (name, login) => Effect.mapError(client.SaveLogin({ name, login }), asDesktopFailed),
        deleteLogin: (name) => Effect.mapError(client.DeleteLogin({ name }), asDesktopFailed),
      }),
    ),
  ).pipe(Layer.provide(layerMainPort(port)));
