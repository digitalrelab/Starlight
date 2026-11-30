import { useStore } from "@starlight/store";
import { clamp } from "@starlight/ui";
import { defineStored, json } from "#renderer/lib/storage.ts";
import { windowWidth } from "#renderer/lib/window.ts";

const MIN = 200;
const MAX = 360;
const DEFAULT = 240;
const MAIN_AREA_MIN = 360;

const toWidth = (value: unknown) => (typeof value === "number" ? value : DEFAULT);

const sidebarWidth = defineStored("sidebar.width", json(toWidth), DEFAULT);

export const useSidebarWidth = () => {
  const saved = useStore(sidebarWidth);
  const max = useStore(windowWidth, (width) => clamp(width - MAIN_AREA_MIN, MIN, MAX));
  return {
    size: clamp(saved, MIN, max),
    min: MIN,
    max,
    onResize: sidebarWidth.set,
    onReset: () => sidebarWidth.set(DEFAULT),
  };
};
