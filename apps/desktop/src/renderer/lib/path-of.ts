import type { Bridge } from "#shared/bridge.ts";

declare global {
  interface Window {
    readonly starlight: Bridge;
  }
}

export const pathOf = (file: File) => window.starlight.pathOf(file);
