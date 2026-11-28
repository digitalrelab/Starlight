import {
  DesktopRpcs,
  type FileToken,
  layerClientProtocol,
  type PixelSample,
  type Rendition,
  SampleFailed,
  TrashFailed,
} from "@starlight/contracts";
import { Context, Effect, Layer, Option } from "effect";
import { RpcClient } from "effect/rpc";
import type { MainPortLike } from "#rpc/transport.ts";

export class Desktop extends Context.Service<
  Desktop,
  {
    readonly sample: (path: string) => Effect.Effect<Option.Option<PixelSample>, SampleFailed>;
    readonly rendition: (token: FileToken, size: number) => Effect.Effect<Option.Option<Rendition>>;
    readonly trash: (path: string) => Effect.Effect<void, TrashFailed>;
  }
>()("@starlight/host/Desktop") {}

export const DesktopLive = (acquire: () => Promise<MainPortLike>) =>
  Layer.effect(Desktop)(
    Effect.map(RpcClient.make(DesktopRpcs), (client) =>
      Desktop.of({
        sample: (path) =>
          client.SamplePixels({ path }).pipe(
            Effect.map(Option.fromNullishOr),
            Effect.mapError(() => new SampleFailed()),
          ),
        rendition: (token, size) =>
          client.ReadRendition({ token, size }).pipe(
            Effect.map(Option.fromNullishOr),
            Effect.orElseSucceed(() => Option.none()),
          ),
        trash: (path) =>
          client.TrashItem({ path }).pipe(Effect.mapError(({ message }) => new TrashFailed({ message }))),
      }),
    ),
  ).pipe(
    Layer.provide(
      layerClientProtocol(async (receive) => {
        const port = await acquire();
        port.on("message", ({ data }) => receive(data));
        port.start();
        return port;
      }),
    ),
  );
