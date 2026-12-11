import { ChatId, GeneratedMediaKind, McpServerId } from "@starlight/contracts";
import { GenerationStore } from "@starlight/core";
import { Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const Row = Schema.Struct({
  id: Schema.String,
  chatId: ChatId,
  server: McpServerId,
  kind: GeneratedMediaKind,
  task: Schema.String,
  startedAt: Schema.Number,
});

export const SqliteGenerationStoreLive = Layer.effect(GenerationStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const findAll = SqlSchema.findAll({
      Request: Schema.Void,
      Result: Row,
      execute: () => sql`
        SELECT id, chat_id AS "chatId", server, kind, task, started_at AS "startedAt"
        FROM generations
      `,
    });

    return GenerationStore.of({
      add: ({ id, chatId, server, kind, task, startedAt }) =>
        sql`
          INSERT INTO generations (id, chat_id, server, kind, task, started_at)
          VALUES (${id}, ${chatId}, ${server}, ${kind}, ${task}, ${startedAt})
        `.pipe(Effect.asVoid, Effect.orDie),
      remove: (id) => sql`DELETE FROM generations WHERE id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
      all: Effect.orDie(findAll()),
    });
  }),
);
