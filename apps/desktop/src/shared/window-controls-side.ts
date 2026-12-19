import type { Bridge } from "./bridge.ts";

export const windowControlsSide: Bridge["windowControlsSide"] =
  process.platform === "win32" ? "right" : "left";
