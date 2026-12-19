import { LocalServers } from "@starlight/core";
import { Effect, Layer } from "effect";
import { byPlatform } from "./by-platform.ts";
import { attempt } from "./error.ts";
import type { Listener } from "./listeners/listener.ts";
import { lsof } from "./listeners/lsof.ts";
import { netstat } from "./listeners/netstat.ts";
import { processTrees } from "./process-tree/index.ts";
import { runProcess } from "./run-process.ts";
import { inSystem32 } from "./system32.ts";

const REQUEST_TIMEOUT = "10 seconds";

const RESPONSE_SUMMARY =
  "\\n\\nStatus: %{http_code}\\nType: %{content_type}\\nRedirects to: %{redirect_url}\\n";

const CURL = byPlatform({ darwin: "/usr/bin/curl", win32: inSystem32("curl.exe") });

const listListeners = byPlatform({ darwin: lsof, win32: netstat });

interface RootListener extends Listener {
  readonly root: number;
}

const findListeners = Effect.fnUntraced(function* (pids: ReadonlyArray<number>) {
  const rootByMember = yield* attempt(() => processTrees.findMembers(pids));
  if (rootByMember.size === 0) return [];
  const listeners = yield* listListeners([...rootByMember.keys()]);
  return listeners.flatMap((listener): ReadonlyArray<RootListener> => {
    const root = rootByMember.get(listener.pid);
    return root === undefined ? [] : [{ ...listener, root }];
  });
});

const portsOf = (pid: number, listeners: ReadonlyArray<RootListener>) => {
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
      file: CURL,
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
