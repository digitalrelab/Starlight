import { join } from "node:path";
import { BrowserWindow, nativeTheme, shell } from "electron";
import { Channel } from "#shared/channels.ts";
import { isolateContents, ISOLATED_PREFERENCES } from "./isolation.ts";
import { watchMenu } from "./menu.ts";
import { guardUnload } from "./unload-guard.ts";
import { followTheme, windowControlOptions } from "./window-controls.ts";
import { followZoom, MIN_WINDOW_SIZE } from "./zoom.ts";

const EXTERNAL_URL = /^(?:https?|mailto):/i;
const READY_TIMEOUT_MS = 5000;

export const appWindows = new Set<BrowserWindow>();

const firstShow = Promise.withResolvers<void>();
export const firstWindowShown = firstShow.promise;

const backgroundColor = () => (nativeTheme.shouldUseDarkColors ? "#12131c" : "#f0f1f5");

export const createWindow = () => {
  const window = new BrowserWindow({
    name: "main",
    windowStatePersistence: true,
    width: 1200,
    height: 780,
    minWidth: MIN_WINDOW_SIZE.width,
    minHeight: MIN_WINDOW_SIZE.height,
    show: false,
    ...windowControlOptions(),
    backgroundColor: backgroundColor(),
    webPreferences: {
      preload: join(import.meta.dirname, "../preload/index.cjs"),
      ...ISOLATED_PREFERENCES,
    },
  });

  appWindows.add(window);
  isolateContents(window.webContents);

  const show = () => {
    clearTimeout(fallback);
    window.webContents.ipc.removeAllListeners(Channel.ready);
    window.show();
    firstShow.resolve();
  };
  const fallback = setTimeout(show, READY_TIMEOUT_MS);
  const recolor = () => {
    window.setBackgroundColor(backgroundColor());
    followTheme(window);
  };
  nativeTheme.on("updated", recolor);
  window.once("closed", () => {
    appWindows.delete(window);
    clearTimeout(fallback);
    nativeTheme.off("updated", recolor);
  });
  window.webContents.ipc.once(Channel.ready, show);
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (EXTERNAL_URL.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event) => {
    if (event.url !== window.webContents.getURL()) event.preventDefault();
  });
  window.webContents.on("will-frame-navigate", (event) => {
    if (event.initiator?.parent) event.preventDefault();
  });
  watchMenu(window);
  guardUnload(window);
  followZoom(window);

  const devUrl = process.env["ELECTRON_RENDERER_URL"];
  if (devUrl) void window.loadURL(devUrl);
  else void window.loadFile(join(import.meta.dirname, "../renderer/index.html"));

  return window;
};
