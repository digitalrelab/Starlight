import { setTimeout } from "node:timers/promises";
import { CHAT_PAGE_WIDTH, fitPageHeight, type PagePreview, PagePreviewFailed } from "@starlight/contracts";
import { Effect, Semaphore } from "effect";
import type { WebContents } from "electron";
import { pageUrl } from "#shared/pages.ts";
import { messageOf } from "./message-of.ts";
import { closePageWindow, type OpenPageWindow, PAGE_BACKDROP } from "./page-windows.ts";

const CONCURRENCY = 2;
const INITIAL_HEIGHT = 600;
const SETTLE_MS = 300;
const TIME_LIMIT = "8 seconds";
const QUALITY = 90;
const TIMED_OUT = `The page took longer than ${TIME_LIMIT} to preview. Check for a loop that never ends.`;

const followsFrame = (width: number) =>
  `At ${width}px wide, the page's height depends on the frame's height, so the frame would keep resizing. Let the content set the height, without vh units.`;

const capture = async (contents: WebContents, token: string, width: number) => {
  const { debugger: devtools } = contents;
  const measureAt = async (frameWidth: number, frameHeight: number): Promise<number> => {
    await devtools.sendCommand("Emulation.setDeviceMetricsOverride", {
      width: frameWidth,
      height: frameHeight,
      deviceScaleFactor: 1,
      mobile: false,
    });
    const { result } = await devtools.sendCommand("Runtime.evaluate", {
      expression: "document.documentElement.getBoundingClientRect().height",
    });
    return fitPageHeight(result.value);
  };
  const fitAt = async (frameWidth: number) => {
    const initial = await measureAt(frameWidth, INITIAL_HEIGHT);
    const height = await measureAt(frameWidth, initial);
    if (height !== initial) {
      if ((await measureAt(frameWidth, INITIAL_HEIGHT)) === initial) {
        throw new Error(followsFrame(frameWidth));
      }
      await measureAt(frameWidth, height);
    }
    return height;
  };
  await contents.loadURL(pageUrl(token));
  await contents.insertCSS(PAGE_BACKDROP, { cssOrigin: "user" });
  devtools.attach();
  await measureAt(width, INITIAL_HEIGHT);
  await setTimeout(SETTLE_MS);
  const height = await fitAt(width);
  const { data } = await devtools.sendCommand("Page.captureScreenshot", {
    format: "webp",
    quality: QUALITY,
  });
  return {
    height,
    chatHeight: width === CHAT_PAGE_WIDTH ? height : await fitAt(CHAT_PAGE_WIDTH),
    screenshot: { mediaType: "image/webp" as const, content: new Uint8Array(Buffer.from(data, "base64")) },
  };
};

const attempt = <A>(task: () => Promise<A>) =>
  Effect.tryPromise({
    try: task,
    catch: (cause) => new PagePreviewFailed({ message: messageOf(cause) }),
  });

export const createPagePreviewer = (openPageWindow: OpenPageWindow) => {
  const limit = Semaphore.makeUnsafe(CONCURRENCY);

  return (token: string, width: number): Effect.Effect<PagePreview, PagePreviewFailed> =>
    limit.withPermit(
      Effect.acquireUseRelease(
        attempt(() => openPageWindow(width, INITIAL_HEIGHT)),
        ({ window, logs }) =>
          attempt(() => capture(window.webContents, token, width)).pipe(
            Effect.map((captured) => ({ ...captured, logs })),
            Effect.timeoutOrElse({
              duration: TIME_LIMIT,
              orElse: () => Effect.fail(new PagePreviewFailed({ message: TIMED_OUT })),
            }),
          ),
        ({ window }) => Effect.sync(() => closePageWindow(window)),
      ),
    );
};

export type PreviewPage = ReturnType<typeof createPagePreviewer>;
