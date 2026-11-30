import { useStore } from "@starlight/store";
import { clamp, windowWidth } from "@starlight/ui";
import { MAIN_AREA_MIN_WIDTH, SIDEBAR_MIN_WIDTH } from "#shared/layout.ts";
import { defineStored, json } from "#renderer/lib/storage.ts";

const MAX = 360;
const DEFAULT = 240;

const toWidth = (value: unknown) => (typeof value === "number" ? value : DEFAULT);

const sidebarWidth = defineStored("sidebar.width", json(toWidth), DEFAULT);

export const useSidebarWidth = () => {
  const saved = useStore(sidebarWidth);
  const max = useStore(windowWidth, (width) => clamp(width - MAIN_AREA_MIN_WIDTH, SIDEBAR_MIN_WIDTH, MAX));
  return {
    size: clamp(saved, SIDEBAR_MIN_WIDTH, max),
    min: SIDEBAR_MIN_WIDTH,
    max,
    onResize: sidebarWidth.set,
    onReset: () => sidebarWidth.set(DEFAULT),
  };
};
