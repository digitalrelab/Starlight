import { spawn } from "node:child_process";
import { stripVTControlCharacters } from "node:util";
import { type ProcessCommand, ProcessRunner } from "@starlight/core";
import { Effect, Layer } from "effect";
import { inShell, keepEnd, NOT_STARTED, spawnGroup } from "./command-runner.ts";
import { type Environment, output } from "./command.ts";
import { loginEnv } from "./executable.ts";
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

const NO_MATCHES = 1;

const hasNoMatches = (error: Error) => "code" in error && error.code === NO_MATCHES;

const watch = (group: number) =>
  spawn("/bin/sh", ["-c", STOP_GROUP_AT_EOF, "sh", String(group)], {
    stdio: ["pipe", "ignore", "ignore"],
    detached: true,
  }).on("error", () => {});

const start = ({ command, directory }: ProcessCommand, env: Environment) => {
  const { child, ended } = spawnGroup({ ...inShell(command), directory, env });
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
  const readEnd = keepEnd(child.stdout, child.stderr);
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

const leaderOf = (
  pid: number,
  rows: ReadonlyMap<number, Row>,
  leaders: ReadonlySet<number>,
): number | undefined => {
  const row = rows.get(pid);
  if (!row || pid <= 1) return undefined;
  return leaders.has(row.group) ? row.group : leaderOf(row.parent, rows, leaders);
};

const findPorts = Effect.fnUntraced(function* (pids: ReadonlyArray<number>) {
  const rows = yield* readRows;
  const leaders = new Set(pids);
  const leaderByPid = new Map<number, number>();
  for (const pid of rows.keys()) {
    const leader = leaderOf(pid, rows, leaders);
    if (leader !== undefined) leaderByPid.set(pid, leader);
  }
  if (leaderByPid.size === 0) return new Map<number, ReadonlyArray<number>>();

  const listening = yield* output("/usr/sbin/lsof", [
    "-nP",
    "-a",
    "-p",
    [...leaderByPid.keys()].join(),
    "-iTCP",
    "-sTCP:LISTEN",
    "-Fn",
  ]).pipe(Effect.catchIf(hasNoMatches, () => Effect.succeed("")));

  const found = new Map<number, Set<number>>();
  let leader: number | undefined;
  for (const line of listening.split("\n")) {
    if (line.startsWith("p")) leader = leaderByPid.get(Number(line.slice(1)));
    const port = /^n.*:(\d+)$/.exec(line)?.[1];
    if (leader === undefined || port === undefined) continue;
    found.set(leader, (found.get(leader) ?? new Set()).add(Number(port)));
  }
  return new Map([...found].map(([pid, ports]) => [pid, [...ports].sort((a, b) => a - b)]));
});

export const ProcessRunnerLive = Layer.succeed(ProcessRunner)({
  start: (command) =>
    Effect.flatMap(Effect.interruptible(loginEnv), (env) =>
      Effect.try({ try: () => start(command, env), catch: () => new Error(NOT_STARTED) }),
    ),
  ports: findPorts,
});
