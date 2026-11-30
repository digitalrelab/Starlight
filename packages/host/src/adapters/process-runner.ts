import { spawn } from "node:child_process";
import { setTimeout } from "node:timers/promises";
import { stripVTControlCharacters } from "node:util";
import { ProcessRunner } from "@starlight/core";
import { Effect, Layer } from "effect";
import { CLOSE_TIMEOUT_MS, failureOf, keepEnd, NOT_STARTED, shellArgs } from "./command-runner.ts";
import { type Environment, output } from "./command.ts";
import { loginEnv } from "./executable.ts";

const STOP_GROUP_AT_EOF = `
cat > /dev/null
kill -s TERM -- "-$1" 2> /dev/null
tries=0
while kill -s 0 -- "-$1" 2> /dev/null && [ "$tries" -lt 100 ]; do
  sleep 0.1
  tries=$((tries + 1))
done
kill -s KILL -- "-$1" 2> /dev/null
`;

const watch = (group: number) =>
  spawn("/bin/sh", ["-c", STOP_GROUP_AT_EOF, "sh", String(group)], {
    stdio: ["pipe", "ignore", "ignore"],
    detached: true,
  });

const start = (command: string, directory: string, env: Environment) => {
  const child = spawn("/bin/zsh", shellArgs(command), {
    cwd: directory,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  child.on("error", () => {});
  const { pid } = child;
  if (pid === undefined) throw new Error(NOT_STARTED);

  const watcher = watch(pid);
  watcher.on("error", () => {});
  watcher.stdin.on("error", () => {});
  if (watcher.pid === undefined) {
    process.kill(-pid, "SIGKILL");
    throw new Error(NOT_STARTED);
  }

  const stop = () => void watcher.stdin.end();
  const stopped = new Promise<void>((resolve) => watcher.once("exit", () => resolve()));
  const closed = new Promise<void>((resolve) => child.once("close", () => resolve()));
  const read = keepEnd(child.stdout, child.stderr);
  const ended = new Promise<string | null>((resolve) => {
    child.once("exit", async (code, signal) => {
      stop();
      await stopped;
      await Promise.race([closed, setTimeout(CLOSE_TIMEOUT_MS)]);
      child.stdout.destroy();
      child.stderr.destroy();
      resolve(failureOf(code, signal));
    });
  });

  return {
    pid,
    output: () => {
      const { text, ...cuts } = read();
      return { ...cuts, text: stripVTControlCharacters(text).replace(/\r\n?/g, "\n") };
    },
    ended: Effect.promise(() => ended),
    stop,
  };
};

interface Row {
  readonly parent: number;
  readonly group: number;
}

const readRows = Effect.map(
  output("/bin/ps", ["-axo", "pid=,ppid=,pgid="]),
  (table) =>
    new Map(
      table.split("\n").map((line): [number, Row] => {
        const [pid = 0, parent = 0, group = 0] = line.trim().split(/\s+/).map(Number);
        return [pid, { parent, group }];
      }),
    ),
);

const ownerOf = (
  pid: number,
  rows: ReadonlyMap<number, Row>,
  leaders: ReadonlySet<number>,
): number | undefined => {
  const row = rows.get(pid);
  if (!row || pid <= 1) return undefined;
  return leaders.has(row.group) ? row.group : ownerOf(row.parent, rows, leaders);
};

const findPorts = Effect.fnUntraced(function* (pids: ReadonlyArray<number>) {
  const leaders = new Set(pids);
  const rows = yield* readRows;
  const owners = new Map(
    [...rows.keys()].flatMap((pid): ReadonlyArray<[number, number]> => {
      const owner = ownerOf(pid, rows, leaders);
      return owner === undefined ? [] : [[pid, owner]];
    }),
  );
  const ports = new Map<number, Set<number>>();
  if (owners.size === 0) return ports;
  const listening = yield* output("/usr/sbin/lsof", [
    "-nP",
    "-a",
    "-p",
    [...owners.keys()].join(),
    "-iTCP",
    "-sTCP:LISTEN",
    "-Fn",
  ]).pipe(Effect.orElseSucceed(() => ""));
  let owner: number | undefined;
  for (const line of listening.split("\n")) {
    if (line.startsWith("p")) owner = owners.get(Number(line.slice(1)));
    const port = /^n.*:(\d+)$/.exec(line)?.[1];
    if (owner === undefined || port === undefined) continue;
    ports.set(owner, (ports.get(owner) ?? new Set()).add(Number(port)));
  }
  return ports;
});

export const ProcessRunnerLive = Layer.succeed(ProcessRunner)({
  start: ({ command, directory }) =>
    Effect.flatMap(Effect.interruptible(loginEnv), (env) =>
      Effect.try({
        try: () => start(command, directory, env),
        catch: () => new Error(NOT_STARTED),
      }),
    ),
  ports: (pids) =>
    findPorts(pids).pipe(
      Effect.map(
        (found) => new Map([...found].map(([pid, ports]) => [pid, [...ports].sort((a, b) => a - b)])),
      ),
      Effect.orElseSucceed(() => new Map<number, ReadonlyArray<number>>()),
    ),
});
