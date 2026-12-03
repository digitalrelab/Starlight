import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import {
  CHAT_PAGE_WIDTH,
  PAGE_VIEWPORT,
  PageExportFailed,
  type PageFormat,
  type PageRequest,
  type PageSource,
} from "@starlight/contracts";
import { Effect, Semaphore } from "effect";
import { clipboard, ClipboardItem, type WebContents } from "electron";
import { pageUrl } from "#shared/pages.ts";
import { PDF_CLIPBOARD_TYPE } from "./clipboard-formats.ts";
import { verifyLocalFile } from "./local-files.ts";
import { locateFile } from "./locate-file.ts";
import { messageOf } from "./message-of.ts";
import { PAGE_BACKDROP, settlePage, type WithPageWindow } from "./page-windows.ts";
import { paperSize } from "./paper.ts";

const FRAME_SIZE = "({ width: innerWidth, height: document.documentElement.getBoundingClientRect().height })";
const CONTENT_SIZE = `(({ documentElement: root }) => {
  const { width, height } = root.getBoundingClientRect();
  return root instanceof SVGSVGElement ? { width, height } : { width: innerWidth, height: root.scrollHeight };
})(document)`;
const DOCUMENT_WIDTH = 760;
const PAGE_MARGIN_INCHES = 0.75;
const PAGE_NUMBER = `<div style="width: 100%; text-align: center; font: 9px system-ui; color: #888"><span class="pageNumber"></span></div>`;
const MAX_EDGE = 8000;
const SCALE = 2;
const CSS_PIXELS_PER_INCH = 96;
const TIME_LIMIT = "20 seconds";
const TIMED_OUT = `The page took longer than ${TIME_LIMIT} to export.`;
const UNREADABLE = "This file can’t be exported.";

interface Size {
  readonly width: number;
  readonly height: number;
}

interface Layout {
  readonly width: number;
  readonly measure: string;
  readonly paged: boolean;
}

const LAYOUTS: Record<PageSource["_tag"], Layout> = {
  ChatPage: { width: CHAT_PAGE_WIDTH, measure: FRAME_SIZE, paged: false },
  ProjectPage: { width: PAGE_VIEWPORT.width, measure: CONTENT_SIZE, paged: false },
  Document: { width: DOCUMENT_WIDTH, measure: CONTENT_SIZE, paged: true },
};

const pathOf = async (key: Buffer, token: string) => {
  const file = verifyLocalFile(key, token);
  if (!file) throw new Error(UNREADABLE);
  return (await locateFile(file)).path;
};

const open = async (key: Buffer, contents: WebContents, source: PageSource) => {
  switch (source._tag) {
    case "ChatPage":
      await contents.loadURL(pageUrl(source.token));
      return contents.insertCSS(PAGE_BACKDROP, { cssOrigin: "user" });
    case "ProjectPage":
      return contents.loadURL(pathToFileURL(await pathOf(key, source.token)).href);
    case "Document":
      return contents.loadURL(`data:text/html;base64,${Buffer.from(source.html).toString("base64")}`, {
        baseURLForDataURL: `${pathToFileURL(dirname(await pathOf(key, source.token))).href}/`,
      });
  }
};

const fit = (length: number) => Math.min(MAX_EDGE, Math.max(1, Math.ceil(length)));

const load = async (key: Buffer, contents: WebContents, source: PageSource): Promise<Size> => {
  const layout = LAYOUTS[source._tag];
  await open(key, contents, source);
  await settlePage(contents, { width: layout.width, height: PAGE_VIEWPORT.height }, SCALE);
  const { result } = await contents.debugger.sendCommand("Runtime.evaluate", {
    expression: layout.measure,
    returnByValue: true,
  });
  const { width, height }: Size = result.value;
  return { width: fit(width), height: fit(height) };
};

const printPages = (contents: WebContents) =>
  contents.printToPDF({
    printBackground: true,
    pageSize: paperSize(),
    margins: {
      top: PAGE_MARGIN_INCHES,
      bottom: PAGE_MARGIN_INCHES,
      left: PAGE_MARGIN_INCHES,
      right: PAGE_MARGIN_INCHES,
    },
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: PAGE_NUMBER,
  });

const printSheet = (contents: WebContents, { width, height }: Size) =>
  contents.printToPDF({
    printBackground: true,
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    pageSize: { width: width / CSS_PIXELS_PER_INCH, height: height / CSS_PIXELS_PER_INCH },
    pageRanges: "1",
  });

const capture = async (contents: WebContents, { source, format }: PageRequest, size: Size) => {
  if (format === "pdf") return LAYOUTS[source._tag].paged ? printPages(contents) : printSheet(contents, size);
  const { data } = await contents.debugger.sendCommand("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, ...size, scale: 1 },
  });
  return Buffer.from(data, "base64");
};

const failed = (cause: unknown) => new PageExportFailed({ message: messageOf(cause) });

const attempt = <A>(task: () => Promise<A>) => Effect.tryPromise({ try: task, catch: failed });

const CLIPBOARD_TYPES: Record<PageFormat, string> = { png: "image/png", pdf: PDF_CLIPBOARD_TYPE };

const copy = (format: PageFormat, content: Uint8Array<ArrayBuffer>) =>
  clipboard.write([new ClipboardItem({ [CLIPBOARD_TYPES[format]]: new Blob([content]) })]);

export const createPageExporter = (key: Buffer, withPageWindow: WithPageWindow) => {
  const limit = Semaphore.makeUnsafe(1);

  const render = (request: PageRequest): Effect.Effect<Uint8Array<ArrayBuffer>, PageExportFailed> =>
    limit.withPermit(
      withPageWindow(
        { width: LAYOUTS[request.source._tag].width, height: PAGE_VIEWPORT.height },
        ({ window: { webContents } }) =>
          attempt(async () => {
            const size = await load(key, webContents, request.source);
            return new Uint8Array(await capture(webContents, request, size));
          }).pipe(
            Effect.timeoutOrElse({
              duration: TIME_LIMIT,
              orElse: () => Effect.fail(new PageExportFailed({ message: TIMED_OUT })),
            }),
          ),
        failed,
      ),
    );

  return {
    render,
    copy: (request: PageRequest) =>
      Effect.flatMap(render(request), (content) => attempt(() => copy(request.format, content))),
  };
};

export type PageExporter = ReturnType<typeof createPageExporter>;
