import { contextBridge, ipcRenderer, webFrame, webUtils } from "electron";
import type { Bridge } from "#shared/bridge.ts";
import { Channel } from "#shared/channels.ts";
import { PAGE_COMMANDS } from "#shared/page-commands.ts";
import { windowControlsSide } from "#shared/window-controls-side.ts";
import { fileManagerName } from "./file-manager.ts";

const bridge: Bridge = {
  fileManagerName,
  windowControlsSide,
  pathOf: (file) => webUtils.getPathForFile(file),
};

contextBridge.exposeInMainWorld("starlight", bridge);

window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  if (event.data?.type === Channel.connect) ipcRenderer.send(Channel.connect);
  if (event.data?.type === Channel.ready) ipcRenderer.send(Channel.ready);
  if (event.data?.type === Channel.colorScheme) ipcRenderer.send(Channel.colorScheme, event.data.scheme);
  if (event.data?.type === Channel.prompt) ipcRenderer.send(Channel.prompt, event.data.open === true);
  if (event.data?.type === Channel.historyRequest) ipcRenderer.send(Channel.historyRequest);
  if (event.data?.type === Channel.edit) ipcRenderer.send(Channel.edit, event.data.command);
  if (event.data?.type === Channel.editsSettled) {
    ipcRenderer.send(Channel.editsSettled, Number(event.data.stuck), Number(event.data.adding));
  }
  if (event.data?.type === Channel.zoom) {
    const factor: unknown = event.data.factor;
    if (typeof factor === "number" && Number.isFinite(factor) && factor > 0) {
      webFrame.setZoomFactor(factor);
      ipcRenderer.send(Channel.zoom, factor);
    }
  }
});

ipcRenderer.on(Channel.ports, (event) => {
  window.postMessage({ type: Channel.ports }, "*", event.ports);
});

ipcRenderer.on(Channel.history, (_event, availability) => {
  window.postMessage({ type: Channel.history, availability }, "*");
});

ipcRenderer.on(Channel.zoomStep, (_event, step) => {
  window.postMessage({ type: Channel.zoomStep, step }, "*");
});

ipcRenderer.on(Channel.settleEdits, () => {
  window.postMessage({ type: Channel.settleEdits }, "*");
});

for (const type of PAGE_COMMANDS) {
  ipcRenderer.on(type, () => window.postMessage({ type }, "*"));
}
