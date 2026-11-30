import { spawn } from "node:child_process";
import { stripVTControlCharacters } from "node:util";
import { ProcessRunner } from "@starlight/core";
import { Effect, Layer } from "effect";
import { runProcess } from "./command-runner.ts";
import { findListeningPorts } from "./listening-ports.ts";
import { commandEnv, inShell, keepEnd, NOT_STARTED, type Program, SHELL, spawnGroup } from "./spawn-group.ts";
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

const MERGE_OUTPUT = `exec ${SHELL} -fc "$0" 2>&1`;

const REQUEST_TIMEOUT = "10 seconds";

const RESPONSE_SUMMARY =
  "\\n\\nStatus: %{http_code}\\nType: %{content_type}\\nRedirects to: %{redirect_url}\\n";

const watch = (group: number) =>
  spawn("/bin/sh", ["-c", STOP_GROUP_AT_EOF, "sh", String(group)], {
    stdio: ["pipe", "ignore", "ignore"],
    detached: true,
  }).on("error", () => {});

const start = (program: Program) => {
  const { child, ended } = spawnGroup(program);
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
  start: ({ command, directory, env: secrets }) =>
    Effect.flatMap(Effect.interruptible(commandEnv(secrets)), (env) =>
      Effect.try({
        try: () => start({ ...inShell(MERGE_OUTPUT, command), directory, env }),
        catch: () => new Error(NOT_STARTED),
      }),
    ),
  ports: findListeningPorts,
  request: (url) =>
    runProcess({
      file: "/usr/bin/curl",
      args: ["-qgsS", "--noproxy", "*", "--write-out", RESPONSE_SUMMARY, url],
      directory: "/",
      env: {},
      timeout: REQUEST_TIMEOUT,
    }),
});
