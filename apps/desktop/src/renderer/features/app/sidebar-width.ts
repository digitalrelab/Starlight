import { useStore } from "@starlight/store";
import { clamp } from "@starlight/ui";
import { defineStored, json } from "#renderer/lib/storage.ts";

const MIN = 200;
const MAX = 360;
const DEFAULT = 240;

const toWidth = (value: unknown) => (typeof value === "number" ? clamp(value, MIN, MAX) : DEFAULT);

const sidebarWidth = defineStored("sidebar.width", json(toWidth), DEFAULT);

export const useSidebarWidth = () => ({
  size: useStore(sidebarWidth),
  min: MIN,
  max: MAX,
  onResize: sidebarWidth.set,
  onReset: () => sidebarWidth.set(DEFAULT),
});
