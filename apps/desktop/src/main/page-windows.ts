import { setTimeout } from "node:timers/promises";
import type { Dimensions } from "@starlight/contracts";
import { Effect } from "effect";
import { BrowserWindow, type Session, session, type WebContents } from "electron";
import { isolateContents, ISOLATED_PREFERENCES, isolateSession } from "./isolation.ts";
import { servePages } from "./pages.ts";

const PARTITION = "page-previews";
const LOG_LIMIT = 20;
const LOG_LENGTH = 500;
const SETTLE_MS = 300;

export const PAGE_BACKDROP = ":root { background: var(--background); }";

const openSession = async (key: Buffer) => {
  const pages = session.fromPartition(PARTITION);
  await isolateSession(pages, () => false);
  servePages(key, pages.protocol);
  return pages;
};

const openWindow = (pages: Session, { width, height }: Dimensions) => {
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

const closeWindow = (window: BrowserWindow) => {
  window.webContents.forcefullyCrashRenderer();
  window.destroy();
};

type PageWindow = ReturnType<typeof openWindow>;

export const createPageWindows = (key: Buffer) => {
  let pages: ReturnType<typeof openSession> | undefined;
  return <A, E>(
    size: Dimensions,
    use: (page: PageWindow) => Effect.Effect<A, E>,
    fail: (cause: unknown) => E,
  ): Effect.Effect<A, E> =>
    Effect.acquireUseRelease(
      Effect.tryPromise({
        try: async () => openWindow(await (pages ??= openSession(key)), size),
        catch: fail,
      }),
      use,
      ({ window }) => Effect.sync(() => closeWindow(window)),
    );
};

export type WithPageWindow = ReturnType<typeof createPageWindows>;

export const settlePage = async (contents: WebContents, viewport: Dimensions, scale: number) => {
  contents.debugger.attach();
  await contents.debugger.sendCommand("Emulation.setDeviceMetricsOverride", {
    ...viewport,
    deviceScaleFactor: scale,
    mobile: false,
  });
  await contents.executeJavaScript("document.fonts.ready.then(() => undefined)");
  await setTimeout(SETTLE_MS);
};
