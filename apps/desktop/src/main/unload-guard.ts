import { once } from "node:events";
import { app, type BrowserWindow, dialog, type WebContents } from "electron";
import { Channel } from "#shared/channels.ts";

const SETTLE_TIMEOUT_MS = 5000;

let quitting = false;

export const watchQuit = () =>
  app.on("before-quit", () => {
    quitting = true;
  });

const settleEdits = (webContents: WebContents): Promise<number | null> => {
  const signal = AbortSignal.timeout(SETTLE_TIMEOUT_MS);
  const settled = once(webContents.ipc, Channel.editsSettled, { signal });
  webContents.send(Channel.settleEdits);
  return settled.then(
    ([, stuck]) => stuck,
    () => null,
  );
};

const messageFor = (stuck: number | null) => {
  if (stuck === null) return "Some edits are still being saved.";
  return stuck === 1
    ? "1 file has edits that couldn’t be saved."
    : `${stuck} files have edits that couldn’t be saved.`;
};

const confirmDiscard = async (window: BrowserWindow, stuck: number | null) => {
  const { response } = await dialog.showMessageBox(window, {
    type: "warning",
    message: messageFor(stuck),
    detail: "If you leave now, you’ll lose them.",
    buttons: ["Keep Editing", "Discard Edits"],
    defaultId: 0,
    cancelId: 0,
  });
  return response === 1;
};

export const guardUnload = (window: BrowserWindow) => {
  const { webContents } = window;
  const reload = () => webContents.reload();
  let requested = reload;
  let leave = reload;
  let settling = false;
  let discarding = false;

  window.on("close", () => {
    requested = quitting ? () => app.quit() : () => window.close();
  });
  webContents.on("did-finish-load", () => {
    discarding = false;
  });
  webContents.on("will-prevent-unload", async (event) => {
    if (discarding) return event.preventDefault();
    leave = requested;
    requested = reload;
    quitting = false;
    if (settling) return;
    settling = true;
    webContents.setBackgroundThrottling(false);
    const stuck = await settleEdits(webContents);
    if (window.isDestroyed()) return;
    webContents.setBackgroundThrottling(true);
    discarding = stuck !== 0 && (await confirmDiscard(window, stuck));
    settling = false;
    if (stuck === 0 || discarding) leave();
  });
};
