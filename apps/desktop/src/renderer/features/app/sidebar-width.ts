import { useStore } from "@starlight/store";
import { clamp } from "@starlight/ui";
import { defineStored, json } from "#renderer/lib/storage.ts";
import { windowWidth } from "#renderer/lib/window-width.ts";

const MIN = 200;
const MAX = 360;
const DEFAULT = 240;
const PANEL_MIN = 352;
const PANEL_MARGIN = 8;

const toWidth = (value: unknown) => (typeof value === "number" ? clamp(value, MIN, MAX) : DEFAULT);

const sidebarWidth = defineStored("sidebar.width", json(toWidth), DEFAULT);

const maxIn = (available: number) => clamp(available - PANEL_MIN - PANEL_MARGIN, MIN, MAX);

export const useSidebarWidth = () => {
  const max = useStore(windowWidth, maxIn);
  return {
    size: Math.min(useStore(sidebarWidth), max),
    min: MIN,
    max,
    onResize: sidebarWidth.set,
    onReset: () => sidebarWidth.set(DEFAULT),
  };
};
