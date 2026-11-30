import { setTimeout } from "node:timers/promises";
import { fitPageHeight, type PagePreview } from "@starlight/contracts";
import { BrowserWindow, session, type WebContents } from "electron";
import { pageUrl } from "#shared/pages.ts";
import { isolateContents, isolateSession } from "./isolation.ts";
import { servePages } from "./pages.ts";

const PARTITION = "page-previews";
const INITIAL_HEIGHT = 600;
const SETTLE_MS = 300;
const TIME_LIMIT_MS = 8_000;
const LOG_LIMIT = 20;
const LOG_LENGTH = 500;
const QUALITY = 90;
const BACKDROP = ":root { background: var(--background); }";
const FOLLOWS_FRAME =
  "The page's height depends on the frame's height, so the frame would keep resizing. Let the content set the height, without vh units.";
const TIMED_OUT = `The page stopped responding for ${TIME_LIMIT_MS / 1000} seconds. Check for a loop that never ends.`;

const openSession = async (key: Buffer) => {
  const pages = session.fromPartition(PARTITION);
  await isolateSession(pages, () => false);
  servePages(key, pages.protocol);
  return pages;
};

const capture = async (contents: WebContents, token: string, width: number) => {
  const { debugger: devtools } = contents;
  const measureAt = async (height: number): Promise<number> => {
    await devtools.sendCommand("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    const { result } = await devtools.sendCommand("Runtime.evaluate", {
      expression: "document.documentElement.getBoundingClientRect().height",
    });
    return fitPageHeight(result.value);
  };
  await contents.loadURL(pageUrl(token));
  await contents.insertCSS(BACKDROP, { cssOrigin: "user" });
  devtools.attach();
  await measureAt(INITIAL_HEIGHT);
  await setTimeout(SETTLE_MS);
  const initial = await measureAt(INITIAL_HEIGHT);
  const height = await measureAt(initial);
  if (height !== initial) {
    if ((await measureAt(INITIAL_HEIGHT)) === initial) throw new Error(FOLLOWS_FRAME);
    await measureAt(height);
  }
  const { data } = await devtools.sendCommand("Page.captureScreenshot", {
    format: "webp",
    quality: QUALITY,
  });
  return { height, content: new Uint8Array(Buffer.from(data, "base64")) };
};

export type PreviewPage = (token: string, width: number) => Promise<PagePreview>;

export const createPagePreviewer = (key: Buffer): PreviewPage => {
  let opened: ReturnType<typeof openSession> | undefined;

  return async (token, width) => {
    opened ??= openSession(key);
    const pages = await opened;
    const window = new BrowserWindow({
      show: false,
      frame: false,
      useContentSize: true,
      width,
      height: INITIAL_HEIGHT,
      webPreferences: {
        session: pages,
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
      },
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

    const timer = new AbortController();
    const timeout = setTimeout(TIME_LIMIT_MS, undefined, { signal: timer.signal }).then(() => {
      throw new Error(TIMED_OUT);
    });
    try {
      const { height, content } = await Promise.race([capture(webContents, token, width), timeout]);
      return { height, logs, screenshot: { mediaType: "image/webp", content } };
    } finally {
      timer.abort();
      webContents.forcefullyCrashRenderer();
      window.destroy();
    }
  };
};
