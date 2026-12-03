import { pathToFileURL } from "node:url";
import { PAGE_VIEWPORT } from "@starlight/contracts";
import { Effect, Semaphore } from "effect";
import { nativeImage } from "electron";
import { settlePage, type WithPageWindow } from "./page-windows.ts";

const CONCURRENCY = 2;
const TIME_LIMIT = "8 seconds";

export const createPageSnapshots = (withPageWindow: WithPageWindow) => {
  const limit = Semaphore.makeUnsafe(CONCURRENCY);
  return (path: string, pixels: number) =>
    Effect.runPromise(
      limit
        .withPermit(
          withPageWindow(
            PAGE_VIEWPORT,
            ({ window: { webContents } }) =>
              Effect.tryPromise(async () => {
                await webContents.loadURL(pathToFileURL(path).href);
                await settlePage(webContents, PAGE_VIEWPORT, 1);
                const { data } = await webContents.debugger.sendCommand("Page.captureScreenshot", {
                  format: "png",
                  clip: { x: 0, y: 0, ...PAGE_VIEWPORT, scale: pixels / PAGE_VIEWPORT.width },
                });
                return nativeImage.createFromBuffer(Buffer.from(data, "base64"));
              }).pipe(Effect.timeout(TIME_LIMIT)),
            (cause) => cause,
          ),
        )
        .pipe(Effect.orElseSucceed(() => null)),
    );
};

export type SnapshotPage = ReturnType<typeof createPageSnapshots>;
