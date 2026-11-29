import type { ChildProcess } from "node:child_process";
import { setTimeout } from "node:timers/promises";

const EXIT_TIMEOUT_MS = 10_000;

const signalGroup = ({ pid }: ChildProcess, signal: NodeJS.Signals) => {
  if (pid === undefined) return;
  try {
    process.kill(-pid, signal);
  } catch {}
};

export const makeStop = (child: ChildProcess, { group = false } = {}) => {
  const send = (signal: NodeJS.Signals) => (group ? signalGroup(child, signal) : child.kill(signal));
  const ended = new Promise<void>((resolve) => {
    child.once(group ? "close" : "exit", () => resolve());
    child.on("error", () => {
      if (child.pid === undefined) resolve();
    });
  });

  return async (ask: () => void = () => send("SIGTERM")) => {
    ask();
    const expired = setTimeout(EXIT_TIMEOUT_MS, true, { ref: false });
    if (await Promise.race([ended, expired])) send("SIGKILL");
    for (const stream of child.stdio) stream?.destroy();
    await ended;
  };
};
