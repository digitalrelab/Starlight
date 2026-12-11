import { DesktopFailed, DesktopRpcs, SampleFailed, TrashFailed } from "@starlight/contracts";
import { serve } from "@starlight/host/transport";
import { app, type MessagePortMain, shell } from "electron";
import { Effect, Layer, Redacted } from "effect";
import { RpcServer } from "effect/rpc";
import { samplePixels } from "./imaging.ts";
import { verifyLocalFile } from "./local-files.ts";
import { messageOf } from "./message-of.ts";
import type { PreviewPage } from "./page-preview.ts";
import { createPdfMeasurer } from "./pdf-measurer.ts";
import { type Renditions, renditionTypeOf } from "./renditions.ts";
import { deleteLogin, readLogin, saveLogin } from "./saved-login.ts";
import type { ReadStill } from "./stills.ts";

const measurePdf = createPdfMeasurer();

const showBadge = (count: number) => Effect.sync(() => void app.setBadgeCount(count));

const attempt = <A>(task: () => Promise<A>) =>
  Effect.tryPromise({ try: task, catch: (cause) => new DesktopFailed({ message: messageOf(cause) }) });

const desktopServer = (
  key: Buffer,
  renditions: Renditions,
  readStill: ReadStill,
  previewPage: PreviewPage,
  showApp: () => void,
) =>
  RpcServer.layer(DesktopRpcs).pipe(
    Layer.provide(
      DesktopRpcs.toLayer({
        SamplePixels: ({ path }) =>
          Effect.tryPromise({ try: () => samplePixels(readStill, path), catch: () => new SampleFailed() }),
        MeasurePdf: ({ path }) =>
          Effect.tryPromise(() => measurePdf(path)).pipe(Effect.orElseSucceed(() => null)),
        ReadRendition: ({ token, size }) =>
          Effect.tryPromise(async () => {
            const file = verifyLocalFile(key, token);
            const content = file && (await renditions.read(file, size));
            return file && content ? { mediaType: renditionTypeOf(file.path), content } : null;
          }).pipe(Effect.orElseSucceed(() => null)),
        PreviewPage: ({ token, width }) => previewPage(token, width),
        TrashItem: ({ path }) =>
          Effect.tryPromise({
            try: () => shell.trashItem(path),
            catch: (cause) => new TrashFailed({ message: messageOf(cause) }),
          }),
        ShowBadge: ({ count }) => showBadge(count),
        OpenLink: ({ url }) => attempt(() => shell.openExternal(url)),
        ShowApp: () => Effect.sync(showApp),
        ReadLogin: ({ name }) =>
          Effect.map(
            attempt(() => readLogin(name)),
            (login) => (login === null ? null : Redacted.make(login)),
          ),
        SaveLogin: ({ name, login }) => attempt(() => saveLogin(name, Redacted.value(login))),
        DeleteLogin: ({ name }) => attempt(() => deleteLogin(name)),
      }),
    ),
  );

export const serveDesktop = (
  port: MessagePortMain,
  key: Buffer,
  renditions: Renditions,
  readStill: ReadStill,
  previewPage: PreviewPage,
  showApp: () => void,
) =>
  Effect.runFork(
    serve(port, desktopServer(key, renditions, readStill, previewPage, showApp)).pipe(
      Effect.ensuring(showBadge(0)),
    ),
  );
