import type { Bridge } from "#shared/bridge.ts";

declare global {
  interface Window {
    readonly starlight: Bridge;
  }
}

export const { fileManagerName, pathOf, windowControlsSide } = window.starlight;
