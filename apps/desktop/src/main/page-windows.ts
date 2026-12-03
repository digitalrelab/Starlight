import { BrowserWindow, type Session, session } from "electron";
import { isolateContents, ISOLATED_PREFERENCES, isolateSession } from "./isolation.ts";
import { servePages } from "./pages.ts";

const PARTITION = "page-previews";
const LOG_LIMIT = 20;
const LOG_LENGTH = 500;

export const PAGE_BACKDROP = ":root { background: var(--background); }";

const openSession = async (key: Buffer) => {
  const pages = session.fromPartition(PARTITION);
  await isolateSession(pages, () => false);
  servePages(key, pages.protocol);
  return pages;
};

const openWindow = (pages: Session, width: number, height: number) => {
  const window = new BrowserWindow({
    show: false,
    frame: false,
    useContentSize: true,
    width,
    height,
    webPreferences: { ...ISOLATED_PREFERENCES, session: pages, backgroundThrottling: false },
  });
  const { webContents } = window;
  const logs: Array<string> = [];
  isolateContents(webContents);
  webContents.setAudioMuted(true);
  webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  webContents.on("will-frame-navigate", (event) => event.preventDefault());
  webContents.on("console-message", ({ level, message }) => {
    if (logs.length < LOG_LIMIT) logs.push(`${level}: ${message.slice(0, LOG_LENGTH)}`);
  });
  return { window, logs };
};

export const createPageWindows = (key: Buffer) => {
  let pages: ReturnType<typeof openSession> | undefined;
  return async (width: number, height: number) =>
    openWindow(await (pages ??= openSession(key)), width, height);
};

export type OpenPageWindow = ReturnType<typeof createPageWindows>;

export const closePageWindow = (window: BrowserWindow) => {
  window.webContents.forcefullyCrashRenderer();
  window.destroy();
};
