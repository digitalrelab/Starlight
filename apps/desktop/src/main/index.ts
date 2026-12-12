import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { app, BrowserWindow, ipcMain, MessageChannelMain, nativeTheme, protocol, session } from "electron";
import { Channel } from "#shared/channels.ts";
import { isEditCommand } from "#shared/edit-commands.ts";
import { createDeparture } from "./departure.ts";
import { serveDesktop } from "./desktop.ts";
import { superviseHost } from "./host.ts";
import { serveShell } from "./shell.ts";
import { fileScheme, serveFiles } from "./files.ts";
import { isolateSession } from "./isolation.ts";
import { QUITS_WITH_LAST_WINDOW } from "./last-window.ts";
import { installMenu } from "./menu.ts";
import { createPageExporter } from "./page-export.ts";
import { createPagePreviewer } from "./page-preview.ts";
import { createPageSnapshots } from "./page-snapshots.ts";
import { createPageWindows } from "./page-windows.ts";
import { pageScheme, servePages } from "./pages.ts";
import { openRenditions, renditionScheme, serveRenditions } from "./renditions.ts";
import { createStillReader } from "./stills.ts";
import { startUpdater } from "./updater.ts";
import { appWindows, createWindow, firstWindowShown } from "./window.ts";

if (!app.isPackaged) {
  app.setName(`${app.getName()} Dev`);
  app.setPath("userData", join(app.getAppPath(), ".data"));
}
protocol.registerSchemesAsPrivileged([renditionScheme, fileScheme, pageScheme]);

const isThemeSource = (value: unknown): value is typeof nativeTheme.themeSource =>
  value === "system" || value === "light" || value === "dark";

const main = async () => {
  await app.whenReady();
  installMenu();
  await isolateSession(session.defaultSession, (isMainFrame) => isMainFrame);
  const fileKey = randomBytes(32);
  serveFiles(fileKey);
  servePages(fileKey);
  const withPageWindow = createPageWindows(fileKey);
  const readStill = createStillReader(createPageSnapshots(withPageWindow));
  const renditions = openRenditions(readStill);
  serveRenditions(fileKey, renditions);
  const previewPage = createPagePreviewer(withPageWindow);
  const pageExporter = createPageExporter(fileKey, withPageWindow);
  const ensureWindow = () => {
    if (appWindows.size === 0 && !departure.isLeaving()) createWindow();
  };
  const showApp = () => {
    ensureWindow();
    for (const window of appWindows) if (window.isMinimized()) window.restore();
    app.focus({ steal: true });
  };
  const host = superviseHost(
    { STARLIGHT_FILE_KEY: fileKey.toString("hex") },
    (port) => serveDesktop(port, fileKey, renditions, readStill, previewPage, showApp),
    (activity) => departure.setActivity(activity),
    () => {
      for (const window of appWindows) window.webContents.reload();
    },
  );
  const updater = startUpdater(() => departure.recover());
  const departure = createDeparture(host, updater, createWindow);

  ipcMain.on(Channel.colorScheme, (_event, scheme: unknown) => {
    if (isThemeSource(scheme)) nativeTheme.themeSource = scheme;
  });

  ipcMain.on(Channel.edit, (event, command: unknown) => {
    if (isEditCommand(command)) event.sender[command]();
  });

  ipcMain.on(Channel.connect, (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window || event.senderFrame !== event.sender.mainFrame) return;

    const toHost = new MessageChannelMain();
    host.connect({ _tag: "User" }, toHost.port1);
    const toShell = new MessageChannelMain();
    serveShell(toShell.port1, window, updater, departure, renditions, readStill, pageExporter);
    event.sender.postMessage(Channel.ports, null, [toHost.port2, toShell.port2]);
  });

  createWindow();
  void firstWindowShown.then(() => {
    updater.startChecking();
    void renditions.prune();
  });

  app.on("activate", ensureWindow);
  app.on("second-instance", showApp);
  app.on("window-all-closed", () => {
    if (QUITS_WITH_LAST_WINDOW) app.quit();
  });
  app.on("will-quit", host.stop);
};

if (app.requestSingleInstanceLock()) void main();
else app.quit();
