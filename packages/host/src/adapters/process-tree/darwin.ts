import { type ChildProcess, execFile, spawn } from "node:child_process";
import { setTimeout } from "node:timers/promises";
import { promisify } from "node:util";
import { EXIT_TIMEOUT_MS } from "#adapters/stop-process.ts";
import type { ProcessTrees } from "./process-trees.ts";

const KILL_TIMEOUT_MS = 2000;
const LIST_TIMEOUT_MS = 2000;
const POLL_INTERVAL_MS = 100;

const STOP_GROUP_AT_EOF = `
cat > /dev/null
kill -s TERM -- "-$1" 2> /dev/null
polls=0
while kill -s 0 -- "-$1" 2> /dev/null && [ "$polls" -lt ${EXIT_TIMEOUT_MS / POLL_INTERVAL_MS} ]; do
  sleep ${POLL_INTERVAL_MS / 1000}
  polls=$((polls + 1))
done
kill -s KILL -- "-$1" 2> /dev/null
`;

const execute = promisify(execFile);

const signalGroup = (group: number, signal: NodeJS.Signals | 0) => {
  try {
    process.kill(-group, signal);
    return "Sent";
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ESRCH" ? "Gone" : "Refused";
  }
};

const hasLiveMember = async (group: number) => {
  try {
    const { stdout } = await execute("/bin/ps", ["-axo", "pgid=,stat="], { timeout: LIST_TIMEOUT_MS });
    return stdout.split("\n").some((line) => {
      const [id, state] = line.trim().split(/\s+/);
      return Number(id) === group && !state?.startsWith("Z");
    });
  } catch {
    return true;
  }
};

const isRunning = async (group: number) => {
  const result = signalGroup(group, 0);
  return result === "Refused" ? hasLiveMember(group) : result === "Sent";
};

const endsWithin = async (group: number, timeout: number) => {
  const deadline = performance.now() + timeout;
  while (await isRunning(group)) {
    if (performance.now() >= deadline) return false;
    await setTimeout(POLL_INTERVAL_MS);
  }
  return true;
};

const forceStop = (group: number) => {
  signalGroup(group, "SIGKILL");
  return endsWithin(group, KILL_TIMEOUT_MS);
};

const stopGroup = async ({ stdio }: ChildProcess, group: number) => {
  signalGroup(group, "SIGTERM");
  const stopped = (await endsWithin(group, EXIT_TIMEOUT_MS)) || (await forceStop(group));
  for (const stream of stdio) stream?.destroy();
  return stopped;
};

const startGuard = (group: number) => {
  const watcher = spawn("/bin/sh", ["-c", STOP_GROUP_AT_EOF, "sh", String(group)], {
    stdio: ["pipe", "ignore", "ignore"],
    detached: true,
  }).on("error", () => {});
  if (watcher.pid === undefined) {
    signalGroup(group, "SIGKILL");
    throw new Error("The process guard couldn't start.");
  }
  watcher.stdin.on("error", () => {});
  const stopped = new Promise<boolean>((resolve) => watcher.once("exit", () => resolve(forceStop(group))));
  const stop = () => {
    watcher.stdin.end();
    return stopped;
  };
  return { stop, stopped };
};

export const darwinProcessTrees: ProcessTrees = {
  start: (invocation, spawnRoot) => {
    const root = spawnRoot({ ...invocation, detached: true });
    const { pid: group } = root;
    if (group === undefined) return { root, stop: () => Promise.resolve(true) };

    const onExit = () => void signalGroup(group, "SIGTERM");
    process.once("exit", onExit);
    root.once("close", () => process.off("exit", onExit));

    let stopping: Promise<boolean> | undefined;
    return { root, stop: () => (stopping ??= stopGroup(root, group)) };
  },
  startGuarded: (invocation, spawnRoot) => {
    const root = spawnRoot({ ...invocation, detached: true });
    if (root.pid !== undefined) return { root, ...startGuard(root.pid) };
    const stopped = Promise.resolve(true);
    return { root, stop: () => stopped, stopped };
  },
};
