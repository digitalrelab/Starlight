import { lstat } from "node:fs/promises";
import { EntryId, LocalSource, ShellRpcs } from "@starlight/contracts";
import { attempt } from "@starlight/host/source-error";
import { serve } from "@starlight/host/transport";
import { type BrowserWindow, dialog, type MessagePortMain, shell } from "electron";
import { Effect, Layer } from "effect";
import { RpcServer } from "effect/rpc";
import { measureAppData } from "./app-data.ts";
import type { DepartureControl } from "./departure.ts";
import type { RenditionCache } from "./rendition-cache.ts";
import type { Updater } from "./updater.ts";

const ShellServerLive = (
  window: BrowserWindow,
  updater: Updater,
  departure: DepartureControl,
  renditions: RenditionCache,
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
        ShowInFileManager: ({ entry: { id } }) =>
          attempt(id, () => lstat(id).then(() => shell.showItemInFolder(id))),
        OpenInDefaultApp: ({ entry: { id } }) =>
          attempt(id, async () => {
            const failure = await shell.openPath(id);
            if (failure) throw new Error(failure);
          }),
        WatchUpdater: () => updater.state,
        CheckForUpdates: () => Effect.sync(updater.check),
        DownloadUpdate: () => Effect.sync(updater.download),
        RestartToUpdate: ({ wait }) => Effect.sync(() => departure.restart(wait)),
        WatchDeparture: () => departure.state,
        CancelDeparture: () => Effect.sync(departure.cancel),
        GetUpdateChanges: ({ since }) => Effect.promise(() => updater.changes(since)),
        GetAppDataUsage: () => Effect.promise(measureAppData),
        ClearRenditions: () => Effect.promise(renditions.clear),
      }),
    ),
  );

export const serveShell = (
  port: MessagePortMain,
  window: BrowserWindow,
  updater: Updater,
  departure: DepartureControl,
  renditions: RenditionCache,
) => Effect.runFork(serve(port, ShellServerLive(window, updater, departure, renditions)));
