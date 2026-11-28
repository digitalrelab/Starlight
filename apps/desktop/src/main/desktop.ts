import { DesktopRpcs, SampleFailed, TrashFailed } from "@starlight/contracts";
import { serve } from "@starlight/host/transport";
import { type MessagePortMain, shell } from "electron";
import { Effect, Layer } from "effect";
import { RpcServer } from "effect/rpc";
import { renderThumbnail, samplePixels, thumbnailTypeOf } from "./imaging.ts";

const DesktopServerLive = RpcServer.layer(DesktopRpcs).pipe(
  Layer.provide(
    DesktopRpcs.toLayer({
      SamplePixels: ({ path }) =>
        Effect.tryPromise({ try: () => samplePixels(path), catch: () => new SampleFailed() }),
      RenderThumbnail: ({ path, size }) =>
        Effect.tryPromise(() => renderThumbnail(path, size)).pipe(
          Effect.map((content) => content && { mediaType: thumbnailTypeOf(path), content }),
          Effect.orElseSucceed(() => null),
        ),
      TrashItem: ({ path }) =>
        Effect.tryPromise({
          try: () => shell.trashItem(path),
          catch: (cause) =>
            new TrashFailed({ message: cause instanceof Error ? cause.message : String(cause) }),
        }),
    }),
  ),
);

export const serveDesktop = (port: MessagePortMain) => Effect.runFork(serve(port, DesktopServerLive));
