import { Effect } from "effect";
import { output } from "./command.ts";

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

export const findListeningPorts = Effect.fnUntraced(function* (pids: ReadonlyArray<number>) {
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
