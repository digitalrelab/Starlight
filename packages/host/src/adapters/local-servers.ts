import { LocalServers } from "@starlight/core";
import { Effect, Layer } from "effect";
import { output } from "./command.ts";
import { runProcess } from "./run-process.ts";

const REQUEST_TIMEOUT = "10 seconds";

const RESPONSE_SUMMARY =
  "\\n\\nStatus: %{http_code}\\nType: %{content_type}\\nRedirects to: %{redirect_url}\\n";

const NO_MATCHES = 1;

const hasNoMatches = (error: Error) => "code" in error && error.code === NO_MATCHES;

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

interface Listener {
  readonly leader: number;
  readonly address: string;
  readonly port: number;
}

const LOOPBACK = { IPv4: "127.0.0.1", IPv6: "[::1]" };

const findListeners = Effect.fnUntraced(function* (pids: ReadonlyArray<number>) {
  const rows = yield* readRows;
  const leaders = new Set(pids);
  const leaderByPid = new Map<number, number>();
  for (const pid of rows.keys()) {
    const leader = leaderOf(pid, rows, leaders);
    if (leader !== undefined) leaderByPid.set(pid, leader);
  }
  const listeners: Array<Listener> = [];
  if (leaderByPid.size === 0) return listeners;

  const listening = yield* output("/usr/sbin/lsof", [
    "-nP",
    "-a",
    "-p",
    [...leaderByPid.keys()].join(),
    "-iTCP",
    "-sTCP:LISTEN",
    "-Fnt",
  ]).pipe(Effect.catchIf(hasNoMatches, () => Effect.succeed("")));

  let leader: number | undefined;
  let loopback = LOOPBACK.IPv4;
  for (const line of listening.split("\n")) {
    if (line.startsWith("p")) leader = leaderByPid.get(Number(line.slice(1)));
    if (line.startsWith("t")) loopback = line === "tIPv6" ? LOOPBACK.IPv6 : LOOPBACK.IPv4;
    const [, host, port] = /^n(.+):(\d+)$/.exec(line) ?? [];
    if (leader === undefined || host === undefined) continue;
    listeners.push({ leader, address: host === "*" ? loopback : host, port: Number(port) });
  }
  return listeners;
});

const portsOf = (pid: number, listeners: ReadonlyArray<Listener>) => {
  const ports = listeners.filter(({ leader }) => leader === pid).map(({ port }) => port);
  return [...new Set(ports)].sort((a, b) => a - b);
};

export const LocalServersLive = Layer.succeed(LocalServers)({
  ports: (pids) =>
    Effect.map(
      findListeners(pids),
      (listeners) => new Map(pids.map((pid) => [pid, portsOf(pid, listeners)])),
    ),
  request: Effect.fnUntraced(function* (pid, port, path) {
    const listener = (yield* findListeners([pid])).find((each) => each.port === port);
    if (!listener) return yield* Effect.fail(new Error("This port isn't open anymore."));
    return yield* runProcess({
      file: "/usr/bin/curl",
      args: [
        "-qgsS",
        "--noproxy",
        "*",
        "--connect-to",
        `::${listener.address}:${port}`,
        "--write-out",
        RESPONSE_SUMMARY,
        `http://localhost:${port}${path}`,
      ],
      directory: "/",
      env: {},
      timeout: REQUEST_TIMEOUT,
    });
  }),
});
