import { LocalServers } from "@starlight/core";
import { Effect, Layer } from "effect";
import { output } from "./command.ts";
import { attempt } from "./error.ts";
import { processTrees } from "./process-tree/index.ts";
import { runProcess } from "./run-process.ts";

const REQUEST_TIMEOUT = "10 seconds";

const RESPONSE_SUMMARY =
  "\\n\\nStatus: %{http_code}\\nType: %{content_type}\\nRedirects to: %{redirect_url}\\n";

const NO_MATCHES = 1;

const hasNoMatches = (error: Error) => "code" in error && error.code === NO_MATCHES;

interface Listener {
  readonly root: number;
  readonly address: string;
  readonly port: number;
}

const LOOPBACK = { IPv4: "127.0.0.1", IPv6: "[::1]" };

const findListeners = Effect.fnUntraced(function* (pids: ReadonlyArray<number>) {
  const rootByMember = yield* attempt(() => processTrees.findMembers(pids));
  const listeners: Array<Listener> = [];
  if (rootByMember.size === 0) return listeners;

  const listening = yield* output("/usr/sbin/lsof", [
    "-nP",
    "-a",
    "-p",
    [...rootByMember.keys()].join(),
    "-iTCP",
    "-sTCP:LISTEN",
    "-Fnt",
  ]).pipe(Effect.catchIf(hasNoMatches, () => Effect.succeed("")));

  let root: number | undefined;
  let loopback = LOOPBACK.IPv4;
  for (const line of listening.split("\n")) {
    if (line.startsWith("p")) root = rootByMember.get(Number(line.slice(1)));
    if (line.startsWith("t")) loopback = line === "tIPv6" ? LOOPBACK.IPv6 : LOOPBACK.IPv4;
    const [, host, port] = /^n(.+):(\d+)$/.exec(line) ?? [];
    if (root === undefined || host === undefined) continue;
    listeners.push({ root, address: host === "*" ? loopback : host, port: Number(port) });
  }
  return listeners;
});

const portsOf = (pid: number, listeners: ReadonlyArray<Listener>) => {
  const ports = listeners.filter(({ root }) => root === pid).map(({ port }) => port);
  return [...new Set(ports)].sort((a, b) => a - b);
};

export const LocalServersLive = Layer.succeed(LocalServers)({
  ports: (pids) =>
    Effect.map(
      findListeners(pids),
      (listeners) => new Map(pids.map((pid) => [pid, portsOf(pid, listeners)])),
    ),
  request: Effect.fnUntraced(function* (pid, { port, path }) {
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
