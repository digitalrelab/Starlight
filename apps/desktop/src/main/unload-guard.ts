import { once } from "node:events";
import { app, type BrowserWindow, dialog, type WebContents } from "electron";
import { Channel } from "#shared/channels.ts";

const SETTLE_TIMEOUT_MS = 5000;

let quitting = false;

export const expectQuit = () => {
  quitting = true;
};

const onStay = new WeakMap<BrowserWindow, () => void>();

export const closeWindow = (window: BrowserWindow) =>
  new Promise<boolean>((resolve) => {
    window.once("closed", () => resolve(true));
    onStay.set(window, () => resolve(false));
    window.close();
  });

interface Unfinished {
  readonly stuck: number | null;
  readonly adding: number;
}

interface Warning {
  readonly message: string;
  readonly detail: string;
  readonly stay: string;
  readonly leave: string;
}

const settleEdits = (webContents: WebContents): Promise<Unfinished> => {
  const signal = AbortSignal.timeout(SETTLE_TIMEOUT_MS);
  const settled = once(webContents.ipc, Channel.editsSettled, { signal });
  webContents.send(Channel.settleEdits);
  return settled.then(
    ([, stuck, adding]) => ({ stuck, adding }),
    () => ({ stuck: null, adding: 0 }),
  );
};

const editsMessage = (stuck: number | null) => {
  if (stuck === null) return "Some edits are still being saved.";
  return stuck === 1
    ? "1 file has edits that couldn’t be saved."
    : `${stuck} files have edits that couldn’t be saved.`;
};

const warningsFor = ({ stuck, adding }: Unfinished) => {
  const warnings: Array<Warning> = [];
  if (stuck !== 0)
    warnings.push({
      message: editsMessage(stuck),
      detail: "If you leave now, you’ll lose them.",
      stay: "Keep Editing",
      leave: "Discard Edits",
    });
  if (adding > 0)
    warnings.push({
      message: "Files are still being copied.",
      detail: "If you leave now, unfinished copies will be removed. The original files won’t change.",
      stay: "Keep Copying",
      leave: "Stop Copying",
    });
  return warnings;
};

const confirmLeaving = async (window: BrowserWindow, warnings: ReadonlyArray<Warning>) => {
  for (const { message, detail, stay, leave } of warnings) {
    const { response } = await dialog.showMessageBox(window, {
      type: "warning",
      message,
      detail,
      buttons: [stay, leave],
      defaultId: 0,
      cancelId: 0,
    });
    if (response === 0) return false;
  }
  return true;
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
    const warnings = warningsFor(await settleEdits(webContents));
    if (window.isDestroyed()) return;
    webContents.setBackgroundThrottling(true);
    const leaving = await confirmLeaving(window, warnings);
    discarding = leaving && warnings.length > 0;
    settling = false;
    if (leaving) leave();
    else onStay.get(window)?.();
  });
};
