import type { AgentProviderDriver } from "@starlight/core";
import { Effect, Option } from "effect";
import { asError } from "#adapters/error.ts";
import type { AppServer } from "./app-server.ts";
import type { Connection } from "./connection.ts";
import { inputOf } from "./content.ts";
import { ensureProfile, permissionsFor } from "./permissions.ts";
import { failureOf } from "./protocol.ts";

const runTurn = (server: AppServer, threadId: string, turn: object, signal: AbortSignal) => {
  const { promise, resolve, reject } = Promise.withResolvers<string>();
  let message = { id: "", text: "" };
  const unsubscribe = server.listen(({ method, params }) => {
    if (params.threadId !== undefined && params.threadId !== threadId) return;
    switch (method) {
      case "item/agentMessage/delta": {
        const { itemId, delta } = params;
        message = { id: itemId, text: message.id === itemId ? message.text + delta : delta };
        return;
      }
      case "error":
        if (!params.willRetry) reject(new Error(params.error.message));
        return;
      case "turn/completed":
        if (params.turn.status === "completed") resolve(message.text);
        else reject(new Error(failureOf(params.turn)));
        return;
      case "fault":
        reject(new Error(params.message));
    }
  });
  const starting = server.request("turn/start", { threadId, ...turn });
  starting.catch(reject);
  signal.addEventListener("abort", () => {
    reject(signal.reason);
    starting
      .then(({ turn: { id: turnId } }) => server.request("turn/interrupt", { threadId, turnId }))
      .catch(() => {});
  });
  return promise.finally(unsubscribe);
};

export const makeGenerate =
  (connect: () => Promise<Connection>, workingDirectory: string): AgentProviderDriver["generate"] =>
  ({ model, effort, instructions, prompt, schema }) =>
    Effect.tryPromise({
      try: async (signal): Promise<unknown> => {
        const connection = await connect();
        const { server, plugins } = connection;
        const release = server.hold();
        try {
          const { thread, turn, profile } = permissionsFor(connection, workingDirectory, Option.none());
          const opened = await server.request("thread/start", {
            ...thread,
            config: { ...thread.config, web_search: "disabled", "features.image_generation": false },
            model,
            baseInstructions: instructions,
            ephemeral: true,
          });
          const threadId = opened.thread.id;
          try {
            ensureProfile(profile, opened);
            signal.throwIfAborted();
            const params = {
              ...turn,
              input: [inputOf({ _tag: "Text", text: prompt })],
              model,
              effort,
              outputSchema: schema,
              disabledPluginIds: plugins,
            };
            return JSON.parse(await runTurn(server, threadId, params, signal));
          } finally {
            server.request("thread/unsubscribe", { threadId }).catch(() => {});
          }
        } finally {
          release();
        }
      },
      catch: asError,
    });
