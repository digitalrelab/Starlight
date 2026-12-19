import { Effect } from "effect";
import { output } from "#adapters/command.ts";
import { type Listener, type ListListeners, LOOPBACK } from "./listener.ts";

const NO_MATCHES = 1;

const hasNoMatches = (error: Error) => "code" in error && error.code === NO_MATCHES;

const parse = (listening: string) => {
  const listeners: Array<Listener> = [];
  let pid: number | undefined;
  let loopback = LOOPBACK.IPv4;
  for (const line of listening.split("\n")) {
    if (line.startsWith("p")) pid = Number(line.slice(1));
    if (line.startsWith("t")) loopback = line === "tIPv6" ? LOOPBACK.IPv6 : LOOPBACK.IPv4;
    const [, host, port] = /^n(.+):(\d+)$/.exec(line) ?? [];
    if (pid === undefined || host === undefined) continue;
    listeners.push({ pid, address: host === "*" ? loopback : host, port: Number(port) });
  }
  return listeners;
};

export const lsof: ListListeners = (pids) =>
  output("/usr/sbin/lsof", ["-nP", "-a", "-p", pids.join(), "-iTCP", "-sTCP:LISTEN", "-Fnt"]).pipe(
    Effect.catchIf(hasNoMatches, () => Effect.succeed("")),
    Effect.map(parse),
  );
