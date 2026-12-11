import { lstat } from "node:fs/promises";
import { EntryId, LocalSource, ShellRpcs } from "@starlight/contracts";
import { attempt } from "@starlight/host/source-error";
import { serve } from "@starlight/host/transport";
import { type BrowserWindow, dialog, type MessagePortMain, shell } from "electron";
import { Array as Arr, Effect, Layer } from "effect";
import { RpcServer } from "effect/rpc";
import { measureAppData } from "./app-data.ts";
import { readClipboardFiles, writeClipboardFiles } from "./clipboard-formats.ts";
import { copyImage } from "./copy-image.ts";
import type { DepartureControl } from "./departure.ts";
import type { PageExporter } from "./page-export.ts";
import type { Renditions } from "./renditions.ts";
import type { ReadStill } from "./stills.ts";
import { suggestFolders } from "./suggested-folders.ts";
import type { Updater } from "./updater.ts";

const ShellServerLive = (
  window: BrowserWindow,
  updater: Updater,
  departure: DepartureControl,
  renditions: Renditions,
  readStill: ReadStill,
  pages: PageExporter,
) =>
  RpcServer.layer(ShellRpcs).pipe(
    Layer.provide(
      ShellRpcs.toLayer({
        PickDirectory: () =>
          Effect.promise(() =>
            dialog.showOpenDialog(window, { properties: ["openDirectory", "createDirectory"] }),
          ).pipe(
            Effect.map(({ canceled, filePaths: [path] }) =>
              canceled || path === undefined ? null : { source: LocalSource, id: EntryId.make(path) },
            ),
          ),
        SuggestFolders: () => Effect.promise(suggestFolders),
        ShowInFileManager: ({ entry: { id } }) =>
          attempt(id, () => lstat(id).then(() => shell.showItemInFolder(id))),
        OpenInDefaultApp: ({ entry: { id } }) =>
          attempt(id, async () => {
            const failure = await shell.openPath(id);
            if (failure) throw new Error(failure);
          }),
        CopyImage: ({ entry: { id } }) => attempt(id, () => copyImage(readStill, id)),
        CopyEntries: ({ entries }) =>
          Effect.forEach(entries, ({ id }) => attempt(id, () => lstat(id)), {
            concurrency: "unbounded",
            discard: true,
          }).pipe(
            Effect.andThen(
              attempt(entries[0].id, () => writeClipboardFiles(Arr.map(entries, ({ id }) => id))),
            ),
          ),
        ReadClipboardEntries: () =>
          Effect.promise(readClipboardFiles).pipe(
            Effect.map((paths) => paths.map((path) => ({ source: LocalSource, id: EntryId.make(path) }))),
          ),
        WatchUpdater: () => updater.state,
        CheckForUpdates: () => Effect.sync(updater.check),
        DownloadUpdate: () => Effect.sync(updater.download),
        RestartToUpdate: ({ wait }) => Effect.sync(() => departure.restart(wait)),
        WatchDeparture: () => departure.state,
        CancelDeparture: () => Effect.sync(departure.cancel),
        GetUpdateChanges: ({ since }) => Effect.promise(() => updater.changes(since)),
        GetAppDataUsage: () => Effect.promise(measureAppData),
        ClearRenditions: () => Effect.promise(renditions.clear),
        RenderPage: (request) => pages.render(request),
        CopyPage: (request) => pages.copy(request),
      }),
    ),
  );

export const serveShell = (
  port: MessagePortMain,
  window: BrowserWindow,
  updater: Updater,
  departure: DepartureControl,
  renditions: Renditions,
  readStill: ReadStill,
  pages: PageExporter,
) => Effect.runFork(serve(port, ShellServerLive(window, updater, departure, renditions, readStill, pages)));
