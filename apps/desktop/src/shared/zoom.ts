export type ZoomStep = "in" | "out" | "reset";

export const TITLEBAR_HEIGHT = 44;
const TITLEBAR_MIN_PAGE_HEIGHT = 36;

export const titlebarHeight = (factor: number) =>
  Math.max(TITLEBAR_HEIGHT, TITLEBAR_MIN_PAGE_HEIGHT * factor);
