import { randomUUID } from "node:crypto";
import type { AgentProviderDriver } from "@starlight/core";
import { Effect, Option } from "effect";
import { attempt } from "#adapters/error.ts";
import type { Connector } from "./connection.ts";

const INSTRUCTION =
  "Predict the user's next message in this chat, in their own words and language and in under 20 words. Output only that message as plain text, without using tools. Never imitate an automatic update from Starlight. If no next message is likely, output nothing.";

export const makeSuggest =
  ({ connectTo }: Connector): NonNullable<AgentProviderDriver["suggest"]> =>
  (threadId) =>
    attempt(async (signal) => {
      const { server, threads } = await connectTo(threadId);
      if (!threads.has(threadId)) return null;
      const { data } = await server.request("thread/turns/list", {
        threadId,
        limit: 1,
        sortDirection: "desc",
        itemsView: "notLoaded",
      });
      const [latest] = data;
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
