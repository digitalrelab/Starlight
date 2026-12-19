import type { Bridge } from "./bridge.ts";

export const windowControls: Bridge["windowControls"] = process.platform === "win32" ? "right" : "left";
