import { spawn } from "node:child_process";
import { stripVTControlCharacters } from "node:util";
import { type ProcessCommand, ProcessRunner } from "@starlight/core";
import { Effect, Layer } from "effect";
import type { Environment } from "./command.ts";
import { findListeningPorts } from "./listening-ports.ts";
import { commandEnv, inShell, keepEnd, NOT_STARTED, spawnGroup } from "./spawn-group.ts";
import { EXIT_TIMEOUT_MS, POLL_INTERVAL_MS, signalGroup } from "./stop-process.ts";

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

const MERGE_OUTPUT = 'exec /bin/zsh -fc "$0" 2>&1';

const watch = (group: number) =>
  spawn("/bin/sh", ["-c", STOP_GROUP_AT_EOF, "sh", String(group)], {
    stdio: ["pipe", "ignore", "ignore"],
    detached: true,
  }).on("error", () => {});

const start = ({ command, directory }: Omit<ProcessCommand, "env">, env: Environment) => {
  const { file, args } = inShell(MERGE_OUTPUT);
  const { child, ended } = spawnGroup({ file, args: [...args, command], directory, env });
  const { pid } = child;
  if (pid === undefined) throw new Error(NOT_STARTED);
  const watcher = watch(pid);
  if (watcher.pid === undefined) {
    signalGroup(child, "SIGKILL");
    throw new Error(NOT_STARTED);
  }
  watcher.stdin.on("error", () => {});
  const stopped = new Promise<void>((resolve) =>
    watcher.once("exit", () => {
      signalGroup(child, "SIGKILL");
      resolve();
    }),
  );
  child.stderr.resume();
  const readEnd = keepEnd(child.stdout);
  const stop = () => void watcher.stdin.end();
  const settled = ended.then(async (failure) => {
    stop();
    await stopped;
    child.stdout.destroy();
    child.stderr.destroy();
    return failure;
  });

  return {
    pid,
    output: () => {
      const { text, ...cuts } = readEnd();
      return { ...cuts, text: stripVTControlCharacters(text).replace(/\r\n?/g, "\n") };
    },
    ended: Effect.promise(() => settled),
    stop,
  };
};

export const ProcessRunnerLive = Layer.succeed(ProcessRunner)({
  start: (command) =>
    Effect.flatMap(Effect.interruptible(commandEnv(command.env)), (env) =>
      Effect.try({ try: () => start(command, env), catch: () => new Error(NOT_STARTED) }),
    ),
  ports: findListeningPorts,
});
