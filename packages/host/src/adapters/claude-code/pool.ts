import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";
import { makeEnsureStopped } from "#adapters/agent.ts";
import { type Session, setupKey } from "./session.ts";

const IDLE_MS = 10 * 60 * 1000;
const MAX_PARKED = 3;

interface Held<A> {
  readonly value: A;
  readonly timer: ReturnType<typeof setTimeout>;
}

export const makePool = (
  open: (resume: string | undefined, workspace: Option.Option<AgentWorkspace>) => Promise<Session>,
) => {
  const parked = new Map<string, Held<Session>>();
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

  const stop = (id: string, session: Session) => {
    unstopped.set(id, makeEnsureStopped("Claude Code", session.stop));
    return ensureStopped(id);
  };

  const release = (id: string) => {
    const session = unpark(id);
    return session ? stop(id, session) : ensureStopped(id);
  };

  const retire = (id: string) => void release(id).catch(() => {});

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
      }, IDLE_MS),
    };
    spare = held;
    void session.catch(() => {
      if (spare === held) void takeSpare();
    });
    return session;
  };

  return {
    prepare,
    acquire: async (resume: string | undefined, workspace: Option.Option<AgentWorkspace>) => {
      if (resume !== undefined) {
        await ensureStopped(resume);
        const session = unpark(resume);
        if (session?.setup === setupKey(workspace)) return session;
        if (session) await stop(resume, session);
        return open(resume, workspace);
      }
      if (Option.isSome(workspace)) return open(undefined, workspace);
      const session = takeSpare()?.catch(() => open(undefined, workspace)) ?? open(undefined, workspace);
      void prepare().catch(() => {});
      return session;
    },
    park: (session: Session) => {
      const id = session.id;
      if (id === undefined) return session.close();
      retire(id);
      parked.set(id, {
        value: session,
        timer: setTimeout(() => retire(id), IDLE_MS),
      });
      const [oldest] = parked.keys();
      if (parked.size > MAX_PARKED && oldest !== undefined) retire(oldest);
    },
    stop: (session: Session) => {
      const { id } = session;
      const stopped = id === undefined ? session.stop() : stop(id, session);
      void stopped.catch(() => {});
    },
    release,
    closeIdle: () => {
      closeSpare();
      for (const id of parked.keys()) retire(id);
    },
  };
};

export type Pool = ReturnType<typeof makePool>;
