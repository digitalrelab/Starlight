import { setTimeout } from "node:timers/promises";

export const POLL_INTERVAL_MS = 100;

export const endsWithin = async (isRunning: () => boolean | Promise<boolean>, timeout: number) => {
  const deadline = performance.now() + timeout;
  while (await isRunning()) {
    if (performance.now() >= deadline) return false;
    await setTimeout(POLL_INTERVAL_MS);
  }
  return true;
};
