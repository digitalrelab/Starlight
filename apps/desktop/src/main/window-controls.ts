import { type BrowserWindow, type BrowserWindowConstructorOptions, nativeTheme } from "electron";
import { windowControlsSide } from "#shared/window-controls-side.ts";
import { TITLEBAR_HEIGHT, titlebarHeight } from "#shared/zoom.ts";

interface WindowControls {
  readonly options: () => BrowserWindowConstructorOptions;
  readonly fit: (window: BrowserWindow, factor: number) => void;
  readonly recolor: (window: BrowserWindow) => void;
}

const TRAFFIC_LIGHT_POSITION = { x: 14, y: 13 };

const TRANSPARENT = "#00000000";

const symbolColor = () => (nativeTheme.shouldUseDarkColors ? "#d2d2db" : "#20222b");

const BY_SIDE: Record<typeof windowControlsSide, WindowControls> = {
  left: {
    options: () => ({ titleBarStyle: "hiddenInset", trafficLightPosition: TRAFFIC_LIGHT_POSITION }),
    fit: (window, factor) =>
      window.setWindowButtonPosition({
        x: TRAFFIC_LIGHT_POSITION.x,
        y: TRAFFIC_LIGHT_POSITION.y + Math.round((titlebarHeight(factor) - TITLEBAR_HEIGHT) / 2),
      }),
    recolor: () => {},
  },
  right: {
    options: () => ({
      titleBarStyle: "hidden",
      titleBarOverlay: { color: TRANSPARENT, symbolColor: symbolColor(), height: TITLEBAR_HEIGHT },
    }),
    fit: (window, factor) => window.setTitleBarOverlay({ height: Math.round(titlebarHeight(factor)) }),
    recolor: (window) => window.setTitleBarOverlay({ symbolColor: symbolColor() }),
  },
};

export const windowControls = BY_SIDE[windowControlsSide];
