import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { app, BrowserWindow, ipcMain, MessageChannelMain, nativeTheme, protocol } from "electron";
import { Channel } from "#shared/channels.ts";
import { serveDesktop } from "./desktop.ts";
import { superviseHost } from "./host.ts";
import { serveShell } from "./shell.ts";
import { fileScheme, serveFiles } from "./files.ts";
import { installMenu } from "./menu.ts";
import { openRenditionCache, renditionScheme, serveRenditions } from "./renditions.ts";
import { startUpdater } from "./updater.ts";
import { watchQuit } from "./unload-guard.ts";
import { createWindow } from "./window.ts";

if (!app.isPackaged) app.setPath("userData", join(app.getAppPath(), ".data"));
protocol.registerSchemesAsPrivileged([renditionScheme, fileScheme]);

const isThemeSource = (value: unknown): value is typeof nativeTheme.themeSource =>
  value === "system" || value === "light" || value === "dark";

const main = async () => {
  await app.whenReady();
  installMenu();
  const fileKey = randomBytes(32);
  const renditions = openRenditionCache();
  serveRenditions(fileKey, renditions);
  serveFiles(fileKey);
  const host = superviseHost(
    { STARLIGHT_FILE_KEY: fileKey.toString("hex") },
    (port) => serveDesktop(port, fileKey, renditions),
    () => {
      for (const window of BrowserWindow.getAllWindows()) window.webContents.reload();
    },
  );
  const updater = startUpdater();

  ipcMain.on(Channel.colorScheme, (_event, scheme: unknown) => {
    if (isThemeSource(scheme)) nativeTheme.themeSource = scheme;
  });

  ipcMain.on(Channel.connect, (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window || event.senderFrame !== event.sender.mainFrame) return;

    const toHost = new MessageChannelMain();
    host.connect({ _tag: "User" }, toHost.port1);
    const toShell = new MessageChannelMain();
    serveShell(toShell.port1, window, updater, renditions);
    event.sender.postMessage(Channel.ports, null, [toHost.port2, toShell.port2]);
  });

  watchQuit();
  createWindow();

  const ensureWindow = () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  };
  app.on("activate", ensureWindow);
  app.on("second-instance", () => {
    ensureWindow();
    for (const window of BrowserWindow.getAllWindows()) if (window.isMinimized()) window.restore();
    app.focus({ steal: true });
  });
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
  app.on("will-quit", host.stop);
};

if (app.requestSingleInstanceLock()) void main();
else app.quit();
