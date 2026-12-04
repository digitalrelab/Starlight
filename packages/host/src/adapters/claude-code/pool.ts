import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";
import { AGENT_IDLE_MS, makeEnsureStopped } from "#adapters/agent.ts";
import { type Session, setupKey } from "./session.ts";

const MAX_PARKED = 3;

interface Held<A> {
  readonly value: A;
  readonly timer: ReturnType<typeof setTimeout>;
}

export const makePool = (
  open: (resume: string | undefined, workspace: Option.Option<AgentWorkspace>) => Promise<Session>,
) => {
  const parked = new Map<string, Held<Session>>();
  const abandoned = new Map<string, Promise<void>>();
  const unstopped = new Map<string, () => Promise<void>>();
  let spare: Held<Promise<Session>> | undefined;

  const unpark = (id: string) => {
    const held = parked.get(id);
    if (!held) return undefined;
    clearTimeout(held.timer);
    parked.delete(id);
    return held.value;
  };

  const ensureStopped = async (id: string) => {
    const ensurePreviousStopped = unstopped.get(id);
    if (!ensurePreviousStopped) return;
    await ensurePreviousStopped();
    if (unstopped.get(id) === ensurePreviousStopped) unstopped.delete(id);
  };

  const stop = async (session: Session) => {
    const { id } = session;
    if (id === undefined) return void (await session.stop());
    unstopped.set(id, makeEnsureStopped("Claude Code", session.stop));
    return ensureStopped(id);
  };

  const stopInBackground = (session: Session) => void stop(session).catch(() => {});

  const stopParked = (id: string) => {
    const session = unpark(id);
    return session ? stop(session) : ensureStopped(id);
  };

  const retire = (id: string) => void stopParked(id).catch(() => {});

  const takeSpare = () => {
    const held = spare;
    if (!held) return undefined;
    clearTimeout(held.timer);
    spare = undefined;
    return held.value;
  };

  const closeSpare = () =>
    void takeSpare()?.then(
      (session) => session.close(),
      () => {},
    );

  const prepare = () => {
    if (spare) return spare.value;
    const session = open(undefined, Option.none());
    const held = {
      value: session,
      timer: setTimeout(() => {
        if (spare === held) closeSpare();
      }, AGENT_IDLE_MS),
    };
    spare = held;
    void session.catch(() => {
      if (spare === held) void takeSpare();
    });
    return session;
  };

  const resumeSession = async (id: string, workspace: Option.Option<AgentWorkspace>, signal: AbortSignal) => {
    await abandoned.get(id);
    await ensureStopped(id);
    const session = unpark(id);
    if (session?.setup === setupKey(workspace)) return session;
    if (session) await stop(session);
    signal.throwIfAborted();
    return open(id, workspace);
  };

  const startSession = (workspace: Option.Option<AgentWorkspace>) => {
    if (Option.isSome(workspace)) return open(undefined, workspace);
    const session = takeSpare()?.catch(() => open(undefined, workspace)) ?? open(undefined, workspace);
    void prepare().catch(() => {});
    return session;
  };

  const abandon = (id: string | undefined, acquiring: Promise<Session>) => {
    const settled = acquiring.then(stopInBackground, () => {});
    if (id === undefined) return;
    abandoned.set(id, settled);
    void settled.then(() => {
      if (abandoned.get(id) === settled) abandoned.delete(id);
    });
  };

  return {
    prepare,
    running: async () => spare?.value.catch(() => undefined),
    acquire: (id: string | undefined, workspace: Option.Option<AgentWorkspace>, signal: AbortSignal) => {
      const acquiring = id === undefined ? startSession(workspace) : resumeSession(id, workspace, signal);
      signal.addEventListener("abort", () => abandon(id, acquiring));
      return acquiring;
    },
    park: (session: Session) => {
      const id = session.id;
      if (id === undefined) return session.close();
      retire(id);
      parked.set(id, {
        value: session,
        timer: setTimeout(() => retire(id), AGENT_IDLE_MS),
      });
      const [oldest] = parked.keys();
      if (parked.size > MAX_PARKED && oldest !== undefined) retire(oldest);
    },
    stop: stopInBackground,
    release: async (id: string) => {
      await abandoned.get(id);
      await stopParked(id);
    },
    closeIdle: () => {
      closeSpare();
      for (const id of parked.keys()) retire(id);
    },
  };
};

export type Pool = ReturnType<typeof makePool>;
