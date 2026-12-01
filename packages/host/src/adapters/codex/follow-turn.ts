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
