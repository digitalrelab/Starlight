import { BrowserWindow, Menu, type MenuItemConstructorOptions } from "electron";
import { Channel } from "#shared/channels.ts";
import { COMMAND_PALETTE_KEY, CREATE_PALETTE_KEY } from "#shared/command-palette.ts";
import { PROJECT_SWITCHER_KEY } from "#shared/project-switcher.ts";
import { SETTINGS_KEY } from "#shared/settings.ts";
import type { ZoomStep } from "#shared/zoom.ts";
import { historyMenu } from "./history.ts";

const sendToFocused = (channel: string, ...args: ReadonlyArray<unknown>) =>
  BrowserWindow.getFocusedWindow()?.webContents.send(channel, ...args);

const sendItem = (
  label: string,
  accelerator: string,
  channel: string,
  ...args: ReadonlyArray<unknown>
): MenuItemConstructorOptions => ({
  label,
  accelerator,
  click: () => sendToFocused(channel, ...args),
});

const zoomItem = (label: string, accelerator: string, step: ZoomStep) =>
  sendItem(label, accelerator, Channel.zoomStep, step);

export const installMenu = () =>
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        role: "appMenu",
        submenu: [
          { role: "about" },
          { type: "separator" },
          sendItem("Settings…", `CommandOrControl+${SETTINGS_KEY}`, Channel.settings),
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
          sendItem("New…", `CommandOrControl+${CREATE_PALETTE_KEY}`, Channel.createPalette),
          sendItem("New Folder", `CommandOrControl+Shift+${CREATE_PALETTE_KEY}`, Channel.newFolder),
          { type: "separator" },
          { role: "close" },
        ],
      },
      { role: "editMenu" },
      {
        label: "View",
        submenu: [
          sendItem("Command Palette…", `CommandOrControl+${COMMAND_PALETTE_KEY}`, Channel.commandPalette),
          sendItem("Switch Project…", `CommandOrControl+${PROJECT_SWITCHER_KEY}`, Channel.projectSwitcher),
          { type: "separator" },
          { role: "reload" },
          { role: "forceReload" },
          { role: "toggleDevTools" },
          { type: "separator" },
          zoomItem("Actual Size", "CommandOrControl+0", "reset"),
          zoomItem("Zoom In", "CommandOrControl+=", "in"),
          zoomItem("Zoom Out", "CommandOrControl+-", "out"),
          { type: "separator" },
          sendItem("Toggle Hidden Files", "CommandOrControl+Shift+.", Channel.toggleHiddenFiles),
          { type: "separator" },
          { role: "togglefullscreen" },
        ],
      },
      historyMenu,
      { role: "windowMenu" },
    ]),
  );
