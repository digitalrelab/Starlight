import { Effect } from "effect";
import { output } from "#adapters/command.ts";
import { inSystem32 } from "#adapters/system32.ts";
import { type Listener, type ListListeners, LOOPBACK } from "./listener.ts";

const MAX_OUTPUT_BYTES = 16 * 1024 * 1024;

const LISTENING = /^\s*TCP\s+(\S+):(\d+)\s+\S+:0\s.*\s(\d+)\s*$/;

const LOOPBACK_BY_WILDCARD: Readonly<Record<string, string>> = {
  "0.0.0.0": LOOPBACK.IPv4,
  "[::]": LOOPBACK.IPv6,
};

const parse = (line: string): ReadonlyArray<Listener> => {
  const [, host, port, pid] = LISTENING.exec(line) ?? [];
  return host === undefined
    ? []
    : [{ pid: Number(pid), address: LOOPBACK_BY_WILDCARD[host] ?? host, port: Number(port) }];
};

export const netstat: ListListeners = (pids) =>
  output(inSystem32("netstat.exe"), ["-ano"], { maxBuffer: MAX_OUTPUT_BYTES }).pipe(
    Effect.map((connections) =>
      connections
        .split("\n")
        .flatMap(parse)
        .filter(({ pid }) => pids.includes(pid)),
    ),
  );
