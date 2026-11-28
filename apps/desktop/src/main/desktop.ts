import { DesktopRpcs, SampleFailed, TrashFailed } from "@starlight/contracts";
import { serve } from "@starlight/host/transport";
import { type MessagePortMain, shell } from "electron";
import { Effect, Layer } from "effect";
import { RpcServer } from "effect/rpc";
import { samplePixels } from "./imaging.ts";
import { verifyLocalFile } from "./local-files.ts";
import type { PreviewCache } from "./preview-cache.ts";
import { previewTypeOf, readPreview } from "./previews.ts";

const desktopServer = (key: Buffer, previews: PreviewCache) =>
  RpcServer.layer(DesktopRpcs).pipe(
    Layer.provide(
      DesktopRpcs.toLayer({
        SamplePixels: ({ path }) =>
          Effect.tryPromise({ try: () => samplePixels(path), catch: () => new SampleFailed() }),
        ReadPreview: ({ token, size }) =>
          Effect.tryPromise(async () => {
            const file = verifyLocalFile(key, token);
            const content = file && (await readPreview(previews, file, size));
            return file && content ? { mediaType: previewTypeOf(file.path), content } : null;
          }).pipe(Effect.orElseSucceed(() => null)),
        TrashItem: ({ path }) =>
          Effect.tryPromise({
            try: () => shell.trashItem(path),
            catch: (cause) =>
              new TrashFailed({ message: cause instanceof Error ? cause.message : String(cause) }),
          }),
      }),
    ),
  );

export const serveDesktop = (port: MessagePortMain, key: Buffer, previews: PreviewCache) =>
  Effect.runFork(serve(port, desktopServer(key, previews)));
