import type { ChildProcess } from "node:child_process";
import { setTimeout } from "node:timers/promises";

export const EXIT_TIMEOUT_MS = 10_000;

export const makeStop = (child: ChildProcess) => {
  const exited = new Promise<void>((resolve) => {
    child.once("exit", () => resolve());
    child.on("error", () => {
      if (child.pid === undefined) resolve();
    });
  });

  return async (ask: () => void = () => void child.kill("SIGTERM")) => {
    ask();
    const expired = setTimeout(EXIT_TIMEOUT_MS, true);
    if (await Promise.race([exited, expired])) child.kill("SIGKILL");
    for (const stream of child.stdio) stream?.destroy();
    await exited;
  };
};
