import { randomUUID } from "node:crypto";
import type { AgentProviderDriver } from "@starlight/core";
import { Effect, Option } from "effect";
import { attempt } from "#adapters/error.ts";
import type { Connector } from "./connection.ts";

const INSTRUCTION =
  "Write the user's next message as they would, in under 20 words, without using tools. If none is likely, output nothing.";

export const makeSuggest =
  ({ running }: Connector): NonNullable<AgentProviderDriver["suggest"]> =>
  (threadId) =>
    attempt(async (signal) => {
      const connection = await running();
      if (!connection?.threads.has(threadId)) return null;
      const { server } = connection;
      const {
        data: [latest],
      } = await server.request("thread/turns/list", {
        threadId,
        limit: 1,
        sortDirection: "desc",
        itemsView: "notLoaded",
      });
      if (!latest || signal.aborted) return null;
      const requestId = randomUUID();
      signal.addEventListener("abort", () => {
        server.request("thread/sample/cancel", { requestId }).catch(() => {});
      });
      const { text } = await server.request(
        "thread/sample",
        { threadId, expectedTurnId: latest.id, prompt: INSTRUCTION, effort: "low" },
        requestId,
      );
      return text;
    }).pipe(Effect.map(Option.fromNullishOr));
