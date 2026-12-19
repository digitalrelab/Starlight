import type { Effect } from "effect";

export interface Listener {
  readonly pid: number;
  readonly address: string;
  readonly port: number;
}

export const LOOPBACK = { IPv4: "127.0.0.1", IPv6: "[::1]" };

export type ListListeners = (pids: ReadonlyArray<number>) => Effect.Effect<ReadonlyArray<Listener>, Error>;
