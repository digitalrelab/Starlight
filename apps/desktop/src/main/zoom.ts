import { type BrowserWindow, screen } from "electron";
import { Channel } from "#shared/channels.ts";
import { TITLEBAR_HEIGHT, titlebarHeight } from "#shared/zoom.ts";

export const MIN_WINDOW = { width: 720, height: 480 };
const MIN_PAGE = { width: 560, height: 400 };

export const TRAFFIC_LIGHTS = { x: 14, y: 13 };

const grow = (start: number, size: number, min: number, areaStart: number, areaSize: number) =>
  size >= min
    ? { start, size }
    : { start: Math.max(areaStart, Math.min(start, areaStart + areaSize - min)), size: min };

export const followZoom = (window: BrowserWindow) => {
  let factor = 1;

  const limitSize = () => {
    if (window.isFullScreen()) return;
    const bounds = window.getBounds();
    const { workArea } = screen.getDisplayMatching(bounds);
    const fit = (side: "width" | "height") =>
      Math.min(workArea[side], Math.max(MIN_WINDOW[side], Math.ceil(MIN_PAGE[side] * factor)));
    const min = { width: fit("width"), height: fit("height") };
    window.setMinimumSize(min.width, min.height);
    return { bounds, min, workArea };
  };

  const apply = () => {
    const limits = limitSize();
    if (!limits) return;
    const { bounds, min, workArea } = limits;
    if (bounds.width < min.width || bounds.height < min.height) {
      const x = grow(bounds.x, bounds.width, min.width, workArea.x, workArea.width);
      const y = grow(bounds.y, bounds.height, min.height, workArea.y, workArea.height);
      window.setBounds({ x: x.start, y: y.start, width: x.size, height: y.size });
    }
    if (process.platform !== "darwin") return;
    const drop = Math.round((titlebarHeight(factor) - TITLEBAR_HEIGHT) / 2);
    window.setWindowButtonPosition({ x: TRAFFIC_LIGHTS.x, y: TRAFFIC_LIGHTS.y + drop });
  };

  window.webContents.ipc.on(Channel.zoom, (_event, next: number) => {
    factor = next;
    apply();
  });
  window.on("leave-full-screen", apply);
  window.on("move", limitSize);
  screen.on("display-metrics-changed", limitSize);
  window.once("closed", () => screen.off("display-metrics-changed", limitSize));
};
