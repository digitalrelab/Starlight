import type { AgentGeneration } from "@starlight/core";
import { Option } from "effect";
import type { AppServer } from "./app-server.ts";
import type { Connection } from "./connection.ts";
import { inputOf } from "./content.ts";
import { ensureProfile, permissionsFor } from "./permissions.ts";

const finalMessageOf = async (server: AppServer, threadId: string, turn: object, signal: AbortSignal) => {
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
        else reject(new Error(params.turn.error?.message ?? "Codex could not reply."));
        return;
      case "fault":
        reject(new Error(params.message));
    }
  });
  const starting = server.request("turn/start", { threadId, ...turn });
  const abort = () => {
    reject(signal.reason);
    void starting
      .then(({ turn: { id: turnId } }) => server.request("turn/interrupt", { threadId, turnId }))
      .catch(() => {});
  };
  signal.addEventListener("abort", abort);
  starting.catch(reject);
  if (signal.aborted) abort();
  try {
    return await promise;
  } finally {
    signal.removeEventListener("abort", abort);
    unsubscribe();
  }
};

export const generate = async (
  connection: Connection,
  workingDirectory: string,
  { model, effort, instructions, prompt, schema }: AgentGeneration,
  signal: AbortSignal,
): Promise<unknown> => {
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
      const request = {
        ...turn,
        input: [inputOf({ _tag: "Text", text: prompt })],
        model,
        effort,
        outputSchema: schema,
        disabledPluginIds: plugins,
      };
      return JSON.parse(await finalMessageOf(server, threadId, request, signal));
    } finally {
      server.request("thread/unsubscribe", { threadId }).catch(() => {});
    }
  } finally {
    release();
  }
};
