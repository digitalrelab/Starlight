import { DesktopRpcs, PagePreviewFailed, SampleFailed, TrashFailed } from "@starlight/contracts";
import { serve } from "@starlight/host/transport";
import { app, type MessagePortMain, shell } from "electron";
import { Effect, Layer } from "effect";
import { RpcServer } from "effect/rpc";
import { samplePixels } from "./imaging.ts";
import { verifyLocalFile } from "./local-files.ts";
import type { PreviewPage } from "./page-preview.ts";
import { createPdfMeasurer } from "./pdf-measurer.ts";
import type { RenditionCache } from "./rendition-cache.ts";
import { renditionTypeOf, readRendition } from "./renditions.ts";

const measurePdf = createPdfMeasurer();

const showBadge = (count: number) => Effect.sync(() => void app.setBadgeCount(count));

const messageOf = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));

const desktopServer = (key: Buffer, renditions: RenditionCache, previewPage: PreviewPage) =>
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
        PreviewPage: ({ token, width }) =>
          Effect.tryPromise({
            try: () => previewPage(token, width),
            catch: (cause) => new PagePreviewFailed({ message: messageOf(cause) }),
          }),
        TrashItem: ({ path }) =>
          Effect.tryPromise({
            try: () => shell.trashItem(path),
            catch: (cause) => new TrashFailed({ message: messageOf(cause) }),
          }),
        ShowBadge: ({ count }) => showBadge(count),
      }),
    ),
  );

export const serveDesktop = (
  port: MessagePortMain,
  key: Buffer,
  renditions: RenditionCache,
  previewPage: PreviewPage,
) =>
  Effect.runFork(
    serve(port, desktopServer(key, renditions, previewPage)).pipe(Effect.ensuring(showBadge(0))),
  );
