import { darwinProcessTrees } from "./darwin.ts";
import { type ProcessTrees, UnsupportedPlatform } from "./process-trees.ts";

const PLATFORMS: Partial<Record<NodeJS.Platform, ProcessTrees>> = { darwin: darwinProcessTrees };

const unsupported = () => {
  throw new UnsupportedPlatform();
};

export const processTrees: ProcessTrees = PLATFORMS[process.platform] ?? {
  start: unsupported,
  startGuarded: unsupported,
  findMembers: unsupported,
};
