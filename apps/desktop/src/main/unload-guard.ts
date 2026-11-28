import { app, type BrowserWindow, dialog, type WebContents } from "electron";
import { Channel } from "#shared/channels.ts";

const SETTLE_TIMEOUT_MS = 5000;

let quitting = false;

export const watchQuit = () =>
  app.on("before-quit", () => {
    quitting = true;
  });

const settleEdits = (webContents: WebContents) =>
  new Promise<number | null>((resolve) => {
    const finish = (stuck: number | null) => {
      clearTimeout(timeout);
      webContents.ipc.removeAllListeners(Channel.editsSettled);
      webContents.setBackgroundThrottling(true);
      resolve(stuck);
    };
    const timeout = setTimeout(finish, SETTLE_TIMEOUT_MS, null);
    webContents.ipc.once(Channel.editsSettled, (_event, stuck: number) => finish(stuck));
    webContents.setBackgroundThrottling(false);
    webContents.send(Channel.settleEdits);
  });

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
  let closing = false;
  let settling = false;
  let discarding = false;
  let leave = () => {};

  const quit = () => app.quit();
  const close = () => window.close();
  const reload = () => webContents.reload();

  window.on("close", () => {
    closing = true;
  });
  webContents.on("did-finish-load", () => {
    discarding = false;
  });
  webContents.on("will-prevent-unload", async (event) => {
    if (discarding) return event.preventDefault();
    if (closing) leave = quitting ? quit : close;
    else leave = reload;
    quitting = false;
    closing = false;
    if (settling) return;
    settling = true;
    const stuck = await settleEdits(webContents);
    discarding = stuck !== 0 && (await confirmDiscard(window, stuck));
    settling = false;
    if (stuck === 0 || discarding) leave();
  });
};
