import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { setTimeout } from "node:timers/promises";
import { makeEnsureStopped } from "#adapters/agent.ts";
import type { Environment } from "#adapters/command.ts";
import { makeStop } from "#adapters/stop-process.ts";
import { parseVersion } from "#adapters/version.ts";
import {
  type Method,
  type Notification,
  type Reply,
  type ServerRequest,
  fault,
  readFailure,
  readMessage,
  readNotification,
  readReply,
  readServerRequest,
} from "./protocol.ts";

const RESPONSE_TIMEOUT_MS = 30_000;

const STOPPED = "Codex stopped.";

const UNRESPONSIVE = "Codex stopped responding, so Starlight had to stop it. Try again.";

export type Answerer = (request: ServerRequest) => Promise<unknown> | undefined;

const subscribe =
  <A>(subscribers: Set<A>) =>
  (subscriber: A) => {
    subscribers.add(subscriber);
    return () => {
      subscribers.delete(subscriber);
    };
  };

export const startAppServer = (executable: string, env: Environment) => {
  const child = spawn(executable, ["app-server"], {
    env: { ...process.env, ...env },
    stdio: ["pipe", "pipe", "ignore"],
  });
  const confirmStopped = makeEnsureStopped("Codex", makeStop(child));
  const pending = new Map<number | string, PromiseWithResolvers<unknown>>();
  const listeners = new Set<(notification: Notification) => void>();
  const answerers = new Set<Answerer>();
  let next = 0;
  let alive = true;
  let holds = 0;
  let retired = false;

  const send = (message: object) => child.stdin.write(`${JSON.stringify(message)}\n`);

  const notify = (notification: Notification) => {
    for (const listener of listeners) listener(notification);
  };

  const stop = (error: Error) => {
    if (!alive) return;
    alive = false;
    void confirmStopped().catch(() => {});
    for (const waiter of pending.values()) waiter.reject(error);
    pending.clear();
    notify(fault(error.message));
  };

  const stopIfUnused = () => {
    if (retired && holds === 0 && pending.size === 0) stop(new Error(STOPPED));
  };

  const answerOf = (method: string, params: unknown) => {
    const request = readServerRequest({ method, params });
    if (!request) return undefined;
    for (const answerer of answerers) {
      const answer = answerer(request);
      if (answer) return answer;
    }
    return undefined;
  };

  child.on("close", () => stop(new Error(STOPPED)));
  child.on("error", stop);
  child.stdin.on("error", () => stop(new Error(STOPPED)));

  createInterface({ input: child.stdout }).on("line", (line) => {
    const message = readMessage(line);
    if (!message) return;
    const { id, method, params, result, error } = message;
    if (method === undefined) {
      const waiter = id === undefined ? undefined : pending.get(id);
      if (!waiter || id === undefined) return;
      pending.delete(id);
      if (error) waiter.reject(readFailure(error));
      else waiter.resolve(result);
      stopIfUnused();
      return;
    }
    if (id === undefined) {
      const notification = readNotification(method, params);
      if (notification) notify(notification);
      return;
    }
    const answer = answerOf(method, params);
    if (!answer) {
      send({ id, error: { code: -32601, message: "Starlight does not handle this request." } });
      return;
    }
    answer.then(
      (result) => send({ id, result }),
      (error: unknown) => send({ id, error: { code: -32603, message: String(error) } }),
    );
  });

  const request = async <M extends Method>(method: M, params: unknown): Promise<Reply<M>> => {
    if (!alive) throw new Error(STOPPED);
    const id = next++;
    const waiter = Promise.withResolvers<unknown>();
    pending.set(id, waiter);
    send({ id, method, params });
    return readReply(method, await waiter.promise);
  };

  return {
    executable,
    initialize: async () => {
      const { userAgent, codexHome } = await request("initialize", {
        clientInfo: { name: "starlight", title: "Starlight", version: "1" },
        capabilities: { experimentalApi: true },
      });
      send({ method: "initialized" });
      return { version: parseVersion(userAgent), home: codexHome };
    },
    request,
    listen: subscribe(listeners),
    answer: subscribe(answerers),
    hold: () => {
      holds++;
      return () => {
        holds--;
        stopIfUnused();
      };
    },
    retire: () => {
      retired = true;
      stopIfUnused();
    },
    stopIfStuck: async (work: Promise<unknown>) => {
      const settled = Promise.allSettled([work]).then(() => false);
      const stuck = await Promise.race([settled, setTimeout(RESPONSE_TIMEOUT_MS, true)]);
      if (stuck) stop(new Error(UNRESPONSIVE));
    },
    confirmStopped,
    get alive() {
      return alive;
    },
  };
};

export type AppServer = ReturnType<typeof startAppServer>;
