import { BrowserWindow, type MenuItemConstructorOptions, type WebContents } from "electron";
import {
  HISTORY_STEPS,
  type HistoryAvailability,
  type HistoryDirection,
  historyDirections,
} from "#shared/history.ts";

const canStep = ({ navigationHistory }: WebContents, direction: HistoryDirection) =>
  navigationHistory.canGoToOffset(HISTORY_STEPS[direction].offset);

export const stepHistory = (webContents: WebContents, direction: HistoryDirection) => {
  if (canStep(webContents, direction)) {
    webContents.navigationHistory.goToOffset(HISTORY_STEPS[direction].offset);
  }
};

export const historyAvailability = (webContents: WebContents): HistoryAvailability => ({
  back: canStep(webContents, "back"),
  forward: canStep(webContents, "forward"),
});

export const historyMenu: MenuItemConstructorOptions = {
  label: "Go",
  submenu: historyDirections.map((direction) => ({
    id: direction,
    label: HISTORY_STEPS[direction].label,
    accelerator: `CommandOrControl+${HISTORY_STEPS[direction].key}`,
    click: () => {
      const window = BrowserWindow.getFocusedWindow();
      if (window) stepHistory(window.webContents, direction);
    },
  })),
};
