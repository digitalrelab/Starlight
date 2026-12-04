import type { Update, UpdateFailure, UpdaterState } from "@starlight/contracts";
import { openLog } from "@starlight/host/log-file";
import { app, autoUpdater as nativeUpdater } from "electron";
import electronUpdater, { type UpdateInfo } from "electron-updater";
import { Effect, SubscriptionRef } from "effect";
import { appData } from "./app-data.ts";
import { fetchChanges, readChanges } from "./changelog.ts";

const CHECK_INTERVAL_MS = 15 * 60 * 1000;
const MIN_CHECK_GAP_MS = 5 * 60 * 1000;

export const startUpdater = (onInstallFailed: () => void) => {
  const installed = app.getVersion();
  const log = openLog(appData().logs, "updates");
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
    return status === "downloading" || status === "ready";
  };

  const loadChanges = async (version: string, from: string) => {
    try {
      const changes = await fetchChanges(version, from);
      return changes?.since ? changes : null;
    } catch (error) {
      log(`Couldn't load what's new in ${version}`, error);
      return null;
    }
  };

  const completeChanges = async (version: string) => {
    const changes = await loadChanges(version, installed);
    if (changes && current().update?.version === version) patchUpdate({ changes });
  };

  const offer = ({ version, releaseNotes }: UpdateInfo) => {
    if (hasStartedDownload()) return;
    const { update } = current();
    const loaded = update?.version === version && update.changes?.since ? update.changes : null;
    const changes =
      loaded ?? (typeof releaseNotes === "string" ? readChanges(releaseNotes, installed) : null);
    patch({ update: { version, changes, status: "available", progress: 0, failure: null } });
    if (!loaded) void completeChanges(version);
  };

  const fail = (failure: UpdateFailure, error: unknown) => {
    log(`Couldn't ${failure} the update`, error);
    patchUpdate({ status: "available", failure });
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
    autoUpdater.on("update-downloaded", () => patchUpdate({ progress: 1 }));
    nativeUpdater.on("update-downloaded", () => patchUpdate({ status: "ready", failure: null }));
    nativeUpdater.on("error", (error) => {
      fail("install", error);
      onInstallFailed();
    });
  }

  const startChecking = () => {
    if (!app.isPackaged) return;
    check(false);
    setInterval(() => check(false), CHECK_INTERVAL_MS);
    app.on("browser-window-focus", () => check(false));
  };

  const isReady = () => current().update?.status === "ready";

  return {
    state: SubscriptionRef.changes(state),
    startChecking,
    isReady,
    check: () => check(true),
    download: () => {
      if (current().update?.status !== "available") return;
      patchUpdate({ status: "downloading", progress: 0, failure: null });
      electronUpdater.autoUpdater.downloadUpdate().catch((error) => {
        if (current().update?.status === "downloading") fail("download", error);
      });
    },
    install: () => electronUpdater.autoUpdater.quitAndInstall(),
    changes: (since: string) => loadChanges(installed, since),
  };
};

export type Updater = ReturnType<typeof startUpdater>;
