import { type BrowserWindow, type BrowserWindowConstructorOptions, nativeTheme } from "electron";
import { windowControls } from "#shared/window-controls.ts";
import { TITLEBAR_HEIGHT, titlebarHeight } from "#shared/zoom.ts";

interface WindowControls {
  readonly options: () => BrowserWindowConstructorOptions;
  readonly fitTitlebar: (window: BrowserWindow, factor: number) => void;
  readonly followTheme: (window: BrowserWindow) => void;
}

const TRAFFIC_LIGHT_POSITION = { x: 14, y: 13 };

const TRANSPARENT = "#00000000";

const symbolColor = () => (nativeTheme.shouldUseDarkColors ? "#d2d2db" : "#20222b");

const CONTROLS: Record<typeof windowControls, WindowControls> = {
  left: {
    options: () => ({ titleBarStyle: "hiddenInset", trafficLightPosition: TRAFFIC_LIGHT_POSITION }),
    fitTitlebar: (window, factor) =>
      window.setWindowButtonPosition({
        x: TRAFFIC_LIGHT_POSITION.x,
        y: TRAFFIC_LIGHT_POSITION.y + Math.round((titlebarHeight(factor) - TITLEBAR_HEIGHT) / 2),
      }),
    followTheme: () => {},
  },
  right: {
    options: () => ({
      titleBarStyle: "hidden",
      titleBarOverlay: { color: TRANSPARENT, symbolColor: symbolColor(), height: TITLEBAR_HEIGHT },
    }),
    fitTitlebar: (window, factor) =>
      window.setTitleBarOverlay({ height: Math.round(titlebarHeight(factor)) }),
    followTheme: (window) => window.setTitleBarOverlay({ symbolColor: symbolColor() }),
  },
};

export const { options: windowControlOptions, fitTitlebar, followTheme } = CONTROLS[windowControls];
