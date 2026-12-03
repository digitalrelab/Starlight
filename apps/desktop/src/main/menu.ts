import { BrowserWindow, Menu, type MenuItemConstructorOptions } from "electron";
import { Channel } from "#shared/channels.ts";
import { historyDirections } from "#shared/history.ts";
import { PAGE_COMMANDS, type PageCommand } from "#shared/page-commands.ts";
import {
  COMMAND_PALETTE,
  CREATE_PALETTE,
  type MenuCommand,
  PROJECT_SWITCHER,
  SETTINGS,
} from "#shared/menu-commands.ts";
import type { ZoomStep } from "#shared/zoom.ts";
import { historyAvailability, historyMenu, stepHistory } from "./history.ts";

const sendToFocused = (channel: string, ...args: ReadonlyArray<unknown>) =>
  BrowserWindow.getFocusedWindow()?.webContents.send(channel, ...args);

const pageItem = (label: string, accelerator: string, command: PageCommand): MenuItemConstructorOptions => ({
  id: command,
  label,
  accelerator,
  click: () => sendToFocused(command),
});

const commandItem = ({ label, key }: MenuCommand, command: PageCommand) =>
  pageItem(`${label}…`, `CommandOrControl+${key}`, command);

const zoomItem = (label: string, accelerator: string, step: ZoomStep): MenuItemConstructorOptions => ({
  label,
  accelerator,
  click: () => sendToFocused(Channel.zoomStep, step),
});

export const installMenu = () =>
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        role: "appMenu",
        submenu: [
          { role: "about" },
          { type: "separator" },
          commandItem(SETTINGS, Channel.settings),
          { type: "separator" },
          { role: "services" },
          { type: "separator" },
          { role: "hide" },
          { role: "hideOthers" },
          { role: "unhide" },
          { type: "separator" },
          { role: "quit" },
        ],
      },
      {
        label: "File",
        submenu: [
          commandItem(CREATE_PALETTE, Channel.createPalette),
          pageItem("New Folder", `CommandOrControl+Shift+${CREATE_PALETTE.key}`, Channel.newFolder),
          { type: "separator" },
          { role: "close" },
        ],
      },
      { role: "editMenu" },
      {
        label: "View",
        submenu: [
          commandItem(COMMAND_PALETTE, Channel.commandPalette),
          commandItem(PROJECT_SWITCHER, Channel.projectSwitcher),
          { type: "separator" },
          { role: "reload" },
          { role: "forceReload" },
          { role: "toggleDevTools" },
          { type: "separator" },
          zoomItem("Actual Size", "CommandOrControl+0", "reset"),
          zoomItem("Zoom In", "CommandOrControl+=", "in"),
          zoomItem("Zoom Out", "CommandOrControl+-", "out"),
          { type: "separator" },
          pageItem("Toggle Hidden Files", "CommandOrControl+Shift+.", Channel.toggleHiddenFiles),
          { type: "separator" },
          { role: "togglefullscreen" },
        ],
      },
      historyMenu,
      { role: "windowMenu" },
    ]),
  );

const setEnabled = (id: string, enabled: boolean) => {
  const item = Menu.getApplicationMenu()?.getMenuItemById(id);
  if (item) item.enabled = enabled;
};

export const watchMenu = (window: BrowserWindow) => {
  const { webContents } = window;
  let prompting = false;

  const update = () => {
    const availability = historyAvailability(webContents);
    webContents.send(Channel.history, availability);
    if (!window.isFocused()) return;
    for (const command of PAGE_COMMANDS) setEnabled(command, !prompting);
    for (const direction of historyDirections) {
      setEnabled(direction, !prompting && availability[direction]);
    }
  };

  webContents.on("did-navigate-in-page", update);
  webContents.ipc.on(Channel.historyRequest, update);
  webContents.ipc.on(Channel.prompt, (_event, open: boolean) => {
    prompting = open;
    update();
  });
  window.on("focus", update);
  window.on("swipe", (_event, direction) => {
    if (prompting) return;
    if (direction === "left") stepHistory(webContents, "back");
    else if (direction === "right") stepHistory(webContents, "forward");
  });
};
