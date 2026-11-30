import { type BrowserWindow, type Rectangle, type Size, screen } from "electron";
import { Channel } from "#shared/channels.ts";
import { MAIN_AREA_MIN_WIDTH, SIDEBAR_MIN_WIDTH } from "#shared/layout.ts";
import { TITLEBAR_HEIGHT, titlebarHeight } from "#shared/zoom.ts";

export const MIN_WINDOW_SIZE = { width: 720, height: 480 };
const MIN_PAGE_SIZE = { width: SIDEBAR_MIN_WIDTH + MAIN_AREA_MIN_WIDTH, height: 400 };

export const TRAFFIC_LIGHT_POSITION = { x: 14, y: 13 };

const trafficLightPosition = (factor: number) => ({
  x: TRAFFIC_LIGHT_POSITION.x,
  y: TRAFFIC_LIGHT_POSITION.y + Math.round((titlebarHeight(factor) - TITLEBAR_HEIGHT) / 2),
});

const minimumSize = (factor: number, workArea: Size): Size => {
  const minimum = (side: keyof Size) =>
    Math.min(workArea[side], Math.max(MIN_WINDOW_SIZE[side], Math.ceil(MIN_PAGE_SIZE[side] * factor)));
  return { width: minimum("width"), height: minimum("height") };
};

const growWithin = (workArea: Rectangle, bounds: Rectangle, minimum: Size): Rectangle => {
  const width = Math.max(bounds.width, minimum.width);
  const height = Math.max(bounds.height, minimum.height);
  return {
    x: Math.max(workArea.x, Math.min(bounds.x, workArea.x + workArea.width - width)),
    y: Math.max(workArea.y, Math.min(bounds.y, workArea.y + workArea.height - height)),
    width,
    height,
  };
};

export const followZoom = (window: BrowserWindow) => {
  let factor = 1;

  const measure = () => {
    const bounds = window.getBounds();
    const { workArea } = screen.getDisplayMatching(bounds);
    return { bounds, workArea, minimum: minimumSize(factor, workArea) };
  };

  const limitSize = () => {
    if (window.isFullScreen()) return;
    const { minimum } = measure();
    window.setMinimumSize(minimum.width, minimum.height);
  };

  const applyZoom = () => {
    if (window.isFullScreen()) return;
    const { bounds, workArea, minimum } = measure();
    if (bounds.width < minimum.width || bounds.height < minimum.height) {
      window.setBounds(growWithin(workArea, bounds, minimum));
    }
    limitSize();
    window.setWindowButtonPosition(trafficLightPosition(factor));
  };

  window.webContents.ipc.on(Channel.zoom, (_event, next: number) => {
    factor = next;
    applyZoom();
  });
  window.on("leave-full-screen", applyZoom);
  window.on("move", limitSize);
  screen.on("display-metrics-changed", limitSize);
  window.once("closed", () => screen.off("display-metrics-changed", limitSize));
};
