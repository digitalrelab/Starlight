import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { Option } from "effect";
import {
  type Method,
  type Notification,
  type Reply,
  type ToolRequest,
  readFailure,
  readMessage,
  readNotification,
  readReply,
  readToolRequest,
} from "./protocol.ts";

export type Answerer = (request: ToolRequest) => Promise<unknown> | undefined;

const subscribe =
  <A>(subscribers: Set<A>) =>
  (subscriber: A) => {
    subscribers.add(subscriber);
    return () => {
      subscribers.delete(subscriber);
    };
  };

export const startAppServer = (executable: string) => {
  const child = spawn(executable, ["app-server"], { stdio: ["pipe", "pipe", "ignore"] });
  const pending = new Map<
    number | string,
    { resolve: (result: unknown) => void; reject: (error: Error) => void }
  >();
  const listeners = new Set<(notification: Notification) => void>();
  const answerers = new Set<Answerer>();
  let next = 0;
  let alive = true;
  let holds = 0;
  let retired = false;

  const send = (message: object) => child.stdin.write(`${JSON.stringify(message)}\n`);

  const stop = (error: Error) => {
    alive = false;
    for (const waiter of pending.values()) waiter.reject(error);
    pending.clear();
  };

  const stopIfUnused = () => {
    if (!retired || holds > 0 || pending.size > 0) return;
    alive = false;
    child.kill();
  };

  const answerOf = (method: string, params: unknown) => {
    const request = Option.getOrUndefined(readToolRequest({ method, params }));
    if (!request) return undefined;
    for (const answerer of answerers) {
      const answer = answerer(request);
      if (answer) return answer;
    }
    return undefined;
  };

  child.on("exit", () => stop(new Error("Codex stopped.")));
  child.on("error", stop);
  child.stdin.on("error", stop);

  createInterface({ input: child.stdout }).on("line", (line) => {
    const message = Option.getOrUndefined(readMessage(line));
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
      if (notification) for (const listener of listeners) listener(notification);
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
    const result = await new Promise<unknown>((resolve, reject) => {
      if (!alive) return reject(new Error("Codex stopped."));
      const id = next++;
      pending.set(id, { resolve, reject });
      send({ id, method, params });
    });
    return readReply(method, result);
  };

  return {
    initialize: async () => {
      await request("initialize", {
        clientInfo: { name: "starlight", title: "Starlight", version: "1" },
        capabilities: { experimentalApi: true },
      });
      send({ method: "initialized" });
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
    get alive() {
      return alive;
    },
  };
};

export type AppServer = ReturnType<typeof startAppServer>;
