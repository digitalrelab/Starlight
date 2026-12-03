import { setTimeout } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import {
  CHAT_PAGE_WIDTH,
  PageExportFailed,
  type PageFormat,
  type PageOrigin,
  type PageRequest,
} from "@starlight/contracts";
import { Effect, Semaphore } from "effect";
import { clipboard, ClipboardItem, type WebContents } from "electron";
import { pageUrl } from "#shared/pages.ts";
import { PDF_CLIPBOARD_TYPE } from "./clipboard-formats.ts";
import { verifyLocalFile } from "./local-files.ts";
import { locateFile } from "./locate-file.ts";
import { messageOf } from "./message-of.ts";
import { closePageWindow, type OpenPageWindow, PAGE_BACKDROP } from "./page-windows.ts";

const PROJECT_PAGE_WIDTH = 1280;
const WIDTHS: Record<PageOrigin, number> = { chat: CHAT_PAGE_WIDTH, project: PROJECT_PAGE_WIDTH };
const SIZE_EXPRESSIONS: Record<PageOrigin, string> = {
  chat: "({ width: innerWidth, height: document.documentElement.getBoundingClientRect().height })",
  project: `(({ documentElement: root }) => {
    const { width, height } = root.getBoundingClientRect();
    return root instanceof SVGSVGElement ? { width, height } : { width: innerWidth, height: root.scrollHeight };
  })(document)`,
};
const VIEWPORT_HEIGHT = 800;
const MAX_EDGE = 8000;
const SCALE = 2;
const SETTLE_MS = 300;
const CSS_PIXELS_PER_INCH = 96;
const TIME_LIMIT = "20 seconds";
const TIMED_OUT = `The page took longer than ${TIME_LIMIT} to export.`;
const UNREADABLE = "This file can’t be exported.";

interface Size {
  readonly width: number;
  readonly height: number;
}

const urlOf = async (key: Buffer, { token, origin }: PageRequest) => {
  if (origin === "chat") return pageUrl(token);
  const file = verifyLocalFile(key, token);
  if (!file) throw new Error(UNREADABLE);
  return pathToFileURL((await locateFile(file)).path).href;
};

const fit = (length: number) => Math.min(MAX_EDGE, Math.max(1, Math.ceil(length)));

const load = async (contents: WebContents, url: string, origin: PageOrigin): Promise<Size> => {
  const { debugger: devtools } = contents;
  await contents.loadURL(url);
  if (origin === "chat") await contents.insertCSS(PAGE_BACKDROP, { cssOrigin: "user" });
  devtools.attach();
  await devtools.sendCommand("Emulation.setDeviceMetricsOverride", {
    width: WIDTHS[origin],
    height: VIEWPORT_HEIGHT,
    deviceScaleFactor: SCALE,
    mobile: false,
  });
  await contents.executeJavaScript("document.fonts.ready.then(() => undefined)");
  await setTimeout(SETTLE_MS);
  const { result } = await devtools.sendCommand("Runtime.evaluate", {
    expression: SIZE_EXPRESSIONS[origin],
    returnByValue: true,
  });
  const { width, height }: Size = result.value;
  return { width: fit(width), height: fit(height) };
};

const capture = async (contents: WebContents, format: PageFormat, { width, height }: Size) => {
  if (format === "pdf") {
    return contents.printToPDF({
      printBackground: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      pageSize: { width: width / CSS_PIXELS_PER_INCH, height: height / CSS_PIXELS_PER_INCH },
      pageRanges: "1",
    });
  }
  const { data } = await contents.debugger.sendCommand("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height, scale: 1 },
  });
  return Buffer.from(data, "base64");
};

const attempt = <A>(task: () => Promise<A>) =>
  Effect.tryPromise({
    try: task,
    catch: (cause) => new PageExportFailed({ message: messageOf(cause) }),
  });

const CLIPBOARD_TYPES: Record<PageFormat, string> = { png: "image/png", pdf: PDF_CLIPBOARD_TYPE };

const copy = (format: PageFormat, content: Uint8Array<ArrayBuffer>) =>
  clipboard.write([new ClipboardItem({ [CLIPBOARD_TYPES[format]]: new Blob([content]) })]);

export const createPageExporter = (key: Buffer, openPageWindow: OpenPageWindow) => {
  const limit = Semaphore.makeUnsafe(1);

  const render = (request: PageRequest): Effect.Effect<Uint8Array<ArrayBuffer>, PageExportFailed> =>
    limit.withPermit(
      Effect.acquireUseRelease(
        attempt(() => openPageWindow(WIDTHS[request.origin], VIEWPORT_HEIGHT)),
        ({ window: { webContents } }) =>
          attempt(async () => {
            const size = await load(webContents, await urlOf(key, request), request.origin);
            return new Uint8Array(await capture(webContents, request.format, size));
          }).pipe(
            Effect.timeoutOrElse({
              duration: TIME_LIMIT,
              orElse: () => Effect.fail(new PageExportFailed({ message: TIMED_OUT })),
            }),
          ),
        ({ window }) => Effect.sync(() => closePageWindow(window)),
      ),
    );

  return {
    render,
    copy: (request: PageRequest) =>
      Effect.flatMap(render(request), (content) => attempt(() => copy(request.format, content))),
  };
};

export type PageExporter = ReturnType<typeof createPageExporter>;
