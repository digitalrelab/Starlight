import type { ChildProcess } from "node:child_process";
import { setTimeout } from "node:timers/promises";
import { Effect } from "effect";
import { STOP_FAILED } from "./process-tree/process-trees.ts";

export const EXIT_TIMEOUT_MS = 10_000;
export const KILL_TIMEOUT_MS = 2000;

export const makeStop = (child: ChildProcess) => {
  const exited = new Promise<boolean>((resolve) => {
    child.once("exit", () => resolve(true));
    child.on("error", () => {
      if (child.pid === undefined) resolve(true);
    });
  });

  const exitsWithin = (timeout: number) => Promise.race([exited, setTimeout(timeout, false)]);

  const forceStop = () => {
    child.kill("SIGKILL");
    return exitsWithin(KILL_TIMEOUT_MS);
  };

  return async (ask: () => void = () => void child.kill("SIGTERM")) => {
    ask();
    const stopped = (await exitsWithin(EXIT_TIMEOUT_MS)) || (await forceStop());
    for (const stream of child.stdio) stream?.destroy();
    if (!stopped) Effect.runFork(Effect.logWarning(STOP_FAILED, child.spawnfile));
    return stopped;
  };
};
