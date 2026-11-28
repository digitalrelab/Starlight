import type { Update, UpdaterState } from "@starlight/contracts";
import { app, autoUpdater as nativeUpdater } from "electron";
import electronUpdater, { type UpdateInfo } from "electron-updater";
import { Effect, SubscriptionRef } from "effect";
import { fetchChanges, readChanges } from "./changelog.ts";
import { openLog } from "./log.ts";

const CHECK_INTERVAL_MS = 15 * 60 * 1000;
const MIN_CHECK_GAP_MS = 5 * 60 * 1000;

export const startUpdater = () => {
  const installed = app.getVersion();
  const log = openLog("updates");
  const state = Effect.runSync(
    SubscriptionRef.make<UpdaterState>({
      version: installed,
      enabled: app.isPackaged,
      checking: false,
      checkFailed: false,
      update: null,
    }),
  );
  const current = () => SubscriptionRef.getUnsafe(state);
  const patch = (fields: Partial<UpdaterState>) =>
    Effect.runSync(SubscriptionRef.set(state, { ...current(), ...fields }));
  const patchUpdate = (fields: Partial<Update>) => {
    const { update } = current();
    if (update) patch({ update: { ...update, ...fields } });
  };

  const hasStartedDownload = () => {
    const status = current().update?.status;
    return status === "downloading" || status === "downloaded";
  };

  const loadChanges = async (version: string) => {
    const changes = await fetchChanges(version, installed);
    if (changes?.since && current().update?.version === version) patchUpdate({ changes });
  };

  const offer = ({ version, releaseNotes }: UpdateInfo) => {
    if (hasStartedDownload()) return;
    const { update } = current();
    const loaded = update?.version === version && update.changes?.since ? update.changes : null;
    const changes =
      loaded ?? (typeof releaseNotes === "string" ? readChanges(releaseNotes, installed) : null);
    patch({ update: { version, changes, status: "available", progress: 0, failure: null } });
    if (!loaded) {
      loadChanges(version).catch((error) => log(`Couldn't load what's new in ${version}`, error));
    }
  };

  const failInstall = (error: unknown) => {
    log("Couldn't install the update", error);
    patchUpdate({ failure: "install" });
  };

  let attemptedAt = 0;
  const check = (force: boolean) => {
    const { enabled, checking } = current();
    if (!enabled || checking || hasStartedDownload()) return;
    if (!force && Date.now() - attemptedAt < MIN_CHECK_GAP_MS) return;
    attemptedAt = Date.now();
    patch({ checking: true, checkFailed: false });
    electronUpdater.autoUpdater
      .checkForUpdates()
      .then(() => patch({ checking: false }))
      .catch((error) => {
        log("Couldn't check for updates", error);
        patch({ checking: false, checkFailed: true });
      });
  };

  if (app.isPackaged) {
    const { autoUpdater } = electronUpdater;
    autoUpdater.autoDownload = false;
    autoUpdater.on("update-available", offer);
    autoUpdater.on("download-progress", ({ percent }) => patchUpdate({ progress: percent / 100 }));
    autoUpdater.on("update-downloaded", () =>
      patchUpdate({ status: "downloaded", progress: 1, failure: null }),
    );
    nativeUpdater.on("error", failInstall);
    check(false);
    setInterval(() => check(false), CHECK_INTERVAL_MS);
    app.on("browser-window-focus", () => check(false));
  }

  return {
    state: SubscriptionRef.changes(state),
    check: () => check(true),
    download: () => {
      if (current().update?.status !== "available") return;
      patchUpdate({ status: "downloading", progress: 0, failure: null });
      electronUpdater.autoUpdater.downloadUpdate().catch((error) => {
        if (current().update?.status === "downloaded") return failInstall(error);
        log("Couldn't download the update", error);
        patchUpdate({ status: "available", progress: 0, failure: "download" });
      });
    },
    install: () => {
      patchUpdate({ failure: null });
      electronUpdater.autoUpdater.quitAndInstall();
    },
  };
};

export type Updater = ReturnType<typeof startUpdater>;
