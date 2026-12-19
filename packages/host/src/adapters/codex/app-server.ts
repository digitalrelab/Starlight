import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import { AGENT_IDLE_MS, makeEnsureStopped } from "#adapters/agent.ts";
import { makeStop } from "#adapters/stop-process.ts";
import { parseVersion } from "#adapters/version.ts";
import {
  type Method,
  type Notification,
  type Reply,
  type RequestId,
  type ServerRequest,
  closesRequest,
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

export type Answerer = (request: ServerRequest, signal: AbortSignal) => Promise<unknown> | undefined;

interface OpenRequest {
  readonly request: ServerRequest;
  readonly controller: AbortController;
}

const subscribe =
  <A>(subscribers: Set<A>) =>
  (subscriber: A) => {
    subscribers.add(subscriber);
    return () => {
      subscribers.delete(subscriber);
    };
  };

export const startAppServer = (executable: string, env: NodeJS.ProcessEnv) => {
  const child = spawn(executable, ["app-server"], {
    env,
    stdio: ["pipe", "pipe", "ignore"],
    windowsHide: true,
  });
  const confirmStopped = makeEnsureStopped("Codex", makeStop(child));
  const pending = new Map<RequestId, PromiseWithResolvers<unknown>>();
  const openRequests = new Map<RequestId, OpenRequest>();
  const listeners = new Set<(notification: Notification) => void>();
  const answerers = new Set<Answerer>();
  let next = 0;
  let alive = true;
  let holds = 0;
  let retired = false;
  let idle: ReturnType<typeof setTimeout> | undefined;

  const send = (message: object) => child.stdin.write(`${JSON.stringify(message)}\n`);

  const notify = (notification: Notification) => {
    for (const [id, { request, controller }] of openRequests) {
      if (closesRequest(notification, id, request)) controller.abort();
    }
    for (const listener of listeners) listener(notification);
  };

  const stop = (error: Error) => {
    if (!alive) return;
    alive = false;
    clearTimeout(idle);
    void confirmStopped().catch(() => {});
    for (const waiter of pending.values()) waiter.reject(error);
    pending.clear();
    notify(fault(error.message));
  };

  const retire = () => {
    retired = true;
    settle();
  };

  const settle = () => {
    clearTimeout(idle);
    if (!alive || holds > 0 || pending.size > 0) return;
    if (retired) stop(new Error(STOPPED));
    else idle = setTimeout(retire, AGENT_IDLE_MS);
  };

  const answerOf = (request: ServerRequest, signal: AbortSignal) => {
    for (const answerer of answerers) {
      const answer = answerer(request, signal);
      if (answer) return answer;
    }
    return undefined;
  };

  const respond = (id: RequestId, request: ServerRequest | undefined) => {
    const controller = new AbortController();
    const { signal } = controller;
    const answer = request && answerOf(request, signal);
    if (!answer) {
      send({ id, error: { code: -32601, message: "Starlight does not handle this request." } });
      return;
    }
    openRequests.set(id, { request, controller });
    const close = (response: object) => {
      openRequests.delete(id);
      if (!signal.aborted) send({ id, ...response });
    };
    answer.then(
      (result) => close({ result }),
      (error: unknown) => close({ error: { code: -32603, message: String(error) } }),
    );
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
      settle();
      return;
    }
    if (id === undefined) {
      const notification = readNotification(method, params);
      if (notification) notify(notification);
      return;
    }
    respond(id, readServerRequest({ method, params }));
  });

  const request = async <M extends Method>(
    method: M,
    params: unknown,
    id: RequestId = next++,
  ): Promise<Reply<M>> => {
    if (!alive) throw new Error(STOPPED);
    const waiter = Promise.withResolvers<unknown>();
    pending.set(id, waiter);
    settle();
    send({ id, method, params });
    return readReply(method, await waiter.promise);
  };

  return {
    executable,
    env,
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
      settle();
      return () => {
        holds--;
        settle();
      };
    },
    touch: settle,
    retire,
    stopIfStuck: async (work: Promise<unknown>) => {
      const settled = Promise.allSettled([work]).then(() => false);
      const stuck = await Promise.race([settled, sleep(RESPONSE_TIMEOUT_MS, true)]);
      if (stuck) stop(new Error(UNRESPONSIVE));
    },
    confirmStopped,
    get alive() {
      return alive;
    },
  };
};

export type AppServer = ReturnType<typeof startAppServer>;
