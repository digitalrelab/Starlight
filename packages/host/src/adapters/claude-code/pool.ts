import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";
import { setupKey } from "#adapters/agent.ts";
import type { Session } from "./session.ts";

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
  const stopping = new Map<string, Promise<void>>();
  let spare: Held<Promise<Session>> | undefined;

  const unpark = (id: string) => {
    const held = parked.get(id);
    if (!held) return undefined;
    clearTimeout(held.timer);
    parked.delete(id);
    return held.value;
  };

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
        await stopping.get(resume);
        const session = unpark(resume);
        if (session?.setup === setupKey(workspace)) return session;
        await session?.stop();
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
      unpark(id)?.close();
      parked.set(id, {
        value: session,
        timer: setTimeout(() => unpark(id)?.close(), IDLE_MS),
      });
      const [oldest] = parked.keys();
      if (parked.size > MAX_PARKED && oldest !== undefined) unpark(oldest)?.close();
    },
    stop: (session: Session) => {
      const { id } = session;
      const stopped = session.stop();
      if (id === undefined) return;
      stopping.set(id, stopped);
      void stopped.finally(() => {
        if (stopping.get(id) === stopped) stopping.delete(id);
      });
    },
    forget: async (id: string) => {
      await unpark(id)?.stop();
      await stopping.get(id);
    },
    closeIdle: () => {
      closeSpare();
      for (const id of parked.keys()) unpark(id)?.close();
    },
  };
};

export type Pool = ReturnType<typeof makePool>;
