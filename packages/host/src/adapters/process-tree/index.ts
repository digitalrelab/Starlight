import { darwinProcessTrees } from "./darwin.ts";
import { type ProcessTrees, UnsupportedPlatform } from "./process-trees.ts";
import { win32ProcessTrees } from "./win32.ts";

const PLATFORMS: Partial<Record<NodeJS.Platform, ProcessTrees>> = {
  darwin: darwinProcessTrees,
  win32: win32ProcessTrees,
};

const unsupported = () => {
  throw new UnsupportedPlatform();
};

export const processTrees: ProcessTrees = PLATFORMS[process.platform] ?? {
  start: unsupported,
  startGuarded: unsupported,
  findMembers: unsupported,
};
