import { ChatId, ProcessKind } from "@starlight/contracts";
import { ProcessStore } from "@starlight/core";
import { Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const Row = Schema.Struct({ id: Schema.String, chatId: ChatId, kind: ProcessKind, name: Schema.String });

export const SqliteProcessStoreLive = Layer.effect(ProcessStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const takeAll = SqlSchema.findAll({
      Request: Schema.Void,
      Result: Row,
      execute: () => sql`DELETE FROM running_processes RETURNING id, chat_id AS "chatId", kind, name`,
    });

    return ProcessStore.of({
      add: ({ id, chatId, kind, name }) =>
        sql`
          INSERT INTO running_processes (id, chat_id, kind, name) VALUES (${id}, ${chatId}, ${kind}, ${name})
        `.pipe(Effect.asVoid, Effect.orDie),
      remove: (id) => sql`DELETE FROM running_processes WHERE id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
      takeAll: Effect.orDie(takeAll()),
    });
  }),
);
