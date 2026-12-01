import { Effect } from "effect";
import type { AppServer } from "./app-server.ts";
import { turnIdOf } from "./protocol.ts";

export interface FollowedTurn {
  readonly id: Promise<string>;
  readonly started: Promise<void>;
  readonly ended: Promise<void>;
}

export const followTurn = (server: AppServer, id: Promise<string>): FollowedTurn => {
  const started = Promise.withResolvers<void>();
  const ended = Promise.withResolvers<void>();
  const end = () => {
    unsubscribe();
    started.resolve();
    ended.resolve();
  };
  const unsubscribe = server.listen(({ method, params }) => {
    if (method === "fault" && params.threadId === undefined) return end();
    if (method !== "turn/started" && method !== "turn/completed") return;
    void id.then(
      (turnId) => {
        if (turnIdOf(params) !== turnId) return;
        if (method === "turn/started") started.resolve();
        else end();
      },
      () => {},
    );
  });
  id.catch(end);
  return { id, started: started.promise, ended: ended.promise };
};

export const stopTurn = async (server: AppServer, threadId: string, turn: FollowedTurn) => {
  const release = server.hold();
  try {
    const turnId = await turn.id.catch(() => undefined);
    if (turnId === undefined) return;
    await turn.started;
    await server.request("turn/interrupt", { threadId, turnId }).catch(() => {});
    await turn.ended;
    await server.request("thread/backgroundTerminals/clean", { threadId });
  } catch (error) {
    Effect.runFork(Effect.logWarning("Codex's running commands could not be stopped", error));
  } finally {
    release();
  }
};
