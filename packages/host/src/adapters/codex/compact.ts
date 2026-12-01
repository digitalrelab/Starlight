import {
  type AgentProviderDriver,
  type AgentSessionInput,
  type AgentTurnEvent,
  type AgentTurnFailed,
} from "@starlight/core";
import { Effect, Queue, type Scope, Stream } from "effect";
import { asError } from "#adapters/error.ts";
import type { Connection, Connector } from "./connection.ts";
import { trackContext } from "./context.ts";
import { followTurn, stopTurn } from "./follow-turn.ts";
import { hasOverflowed, type Notification, turnIdOf } from "./protocol.ts";
import { reportTo } from "./report.ts";

const NOT_COMPACTED = "Codex couldn't compact the context.";

interface OpenedSession {
  readonly connection: Connection;
  readonly threadId: string;
}

export const startCompaction = ({ server }: Connection, threadId: string) => {
  const { promise, resolve, reject } = Promise.withResolvers<string>();
  const unsubscribe = server.listen(({ method, params }) => {
    if (params.threadId !== undefined && params.threadId !== threadId) return;
    if (method === "turn/started") resolve(params.turn.id);
    if (method === "fault") reject(new Error(params.message));
  });
  server.request("thread/compact/start", { threadId }).catch(reject);
  return promise.finally(unsubscribe);
};

export const makeCompact =
  (
    openSession: (input: AgentSessionInput) => Effect.Effect<OpenedSession, AgentTurnFailed, Scope.Scope>,
    trackStopping: Connector["trackStopping"],
  ): NonNullable<AgentProviderDriver["compact"]> =>
  (input) =>
    Stream.callback<AgentTurnEvent, AgentTurnFailed>((queue) =>
      Effect.gen(function* () {
        const { connection, threadId } = yield* openSession(input);
        const { server, endedTurns } = connection;
        const { offer, fail } = reportTo(queue);
        const onContext = trackContext(input.context, offer);
        let compacted = false;
        let ended = false;

        const onNotification = (notification: Notification) => {
          const { method, params } = notification;
          if (params.threadId !== undefined && params.threadId !== threadId) return;
          const source = turnIdOf(params);
          if (source !== undefined && endedTurns.has(source)) return;
          onContext(notification);
          switch (method) {
            case "item/completed":
              if (params.item.type === "contextCompaction") compacted = true;
              return;
            case "error":
              if (params.willRetry) return;
              ended = true;
              return fail(params.error.message, hasOverflowed(params.error));
            case "turn/completed": {
              const { error } = params.turn;
              ended = true;
              if (compacted) return Queue.endUnsafe(queue);
              return fail(error?.message ?? NOT_COMPACTED, hasOverflowed(error));
            }
            case "fault":
              return fail(params.message);
          }
        };

        yield* Effect.acquireRelease(
          Effect.sync(() => {
            const unsubscribe = server.listen(onNotification);
            const starting = startCompaction(connection, threadId);
            starting.catch((cause) => fail(asError(cause).message));
            return { unsubscribe, turn: followTurn(server, starting) };
          }),
          ({ unsubscribe, turn }) =>
            Effect.sync(() => {
              unsubscribe();
              turn.id.then((turnId) => endedTurns.add(turnId)).catch(() => {});
              if (!ended) trackStopping(connection, threadId, stopTurn(server, threadId, turn));
            }),
        );
      }),
    );
