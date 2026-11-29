import { DesktopRpcs, SampleFailed, TrashFailed } from "@starlight/contracts";
import { serve } from "@starlight/host/transport";
import { app, type MessagePortMain, shell } from "electron";
import { Effect, Layer } from "effect";
import { RpcServer } from "effect/rpc";
import { samplePixels } from "./imaging.ts";
import { verifyLocalFile } from "./local-files.ts";
import { createPdfMeasurer } from "./pdf-measurer.ts";
import type { RenditionCache } from "./rendition-cache.ts";
import { renditionTypeOf, readRendition } from "./renditions.ts";

const measurePdf = createPdfMeasurer();

const showBadge = (count: number) => Effect.sync(() => void app.setBadgeCount(count));

const desktopServer = (key: Buffer, renditions: RenditionCache) =>
  RpcServer.layer(DesktopRpcs).pipe(
    Layer.provide(
      DesktopRpcs.toLayer({
        SamplePixels: ({ path }) =>
          Effect.tryPromise({ try: () => samplePixels(path), catch: () => new SampleFailed() }),
        MeasurePdf: ({ path }) =>
          Effect.tryPromise(() => measurePdf(path)).pipe(Effect.orElseSucceed(() => null)),
        ReadRendition: ({ token, size }) =>
          Effect.tryPromise(async () => {
            const file = verifyLocalFile(key, token);
            const content = file && (await readRendition(renditions, file, size));
            return file && content ? { mediaType: renditionTypeOf(file.path), content } : null;
          }).pipe(Effect.orElseSucceed(() => null)),
        TrashItem: ({ path }) =>
          Effect.tryPromise({
            try: () => shell.trashItem(path),
            catch: (cause) =>
              new TrashFailed({ message: cause instanceof Error ? cause.message : String(cause) }),
          }),
        ShowBadge: ({ count }) => showBadge(count),
      }),
    ),
  );

export const serveDesktop = (port: MessagePortMain, key: Buffer, renditions: RenditionCache) =>
  Effect.runFork(serve(port, desktopServer(key, renditions)).pipe(Effect.ensuring(showBadge(0))));
