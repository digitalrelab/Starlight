import type { ChildProcess } from "node:child_process";
import { setTimeout } from "node:timers/promises";

export const EXIT_TIMEOUT_MS = 10_000;
export const POLL_INTERVAL_MS = 100;

export const signalGroup = ({ pid }: ChildProcess, signal: NodeJS.Signals | 0) => {
  try {
    return pid !== undefined && process.kill(-pid, signal);
  } catch {
    return false;
  }
};

const groupEnd = async (leader: ChildProcess) => {
  while (signalGroup(leader, 0)) await setTimeout(POLL_INTERVAL_MS);
};

export const makeStop = (child: ChildProcess, { group = false } = {}) => {
  const send = (signal: NodeJS.Signals) => (group ? signalGroup(child, signal) : child.kill(signal));
  const exited = new Promise<void>((resolve) => {
    child.once("exit", () => resolve());
    child.on("error", () => {
      if (child.pid === undefined) resolve();
    });
  });

  if (group) {
    const onExit = () => void send("SIGTERM");
    process.once("exit", onExit);
    child.once("close", () => process.off("exit", onExit));
  }

  return async (ask: () => void = () => send("SIGTERM")) => {
    ask();
    const ended = group ? groupEnd(child) : exited;
    const expired = setTimeout(EXIT_TIMEOUT_MS, true);
    if (await Promise.race([ended, expired])) send("SIGKILL");
    for (const stream of child.stdio) stream?.destroy();
    await ended;
  };
};
