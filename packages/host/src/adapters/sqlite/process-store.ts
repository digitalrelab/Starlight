import { ChatId } from "@starlight/contracts";
import { ProcessStore } from "@starlight/core";
import { Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

const Row = Schema.Struct({ chatId: ChatId, name: Schema.String });

export const SqliteProcessStoreLive = Layer.effect(ProcessStore)(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const takeAll = SqlSchema.findAll({
      Request: Schema.Void,
      Result: Row,
      execute: () => sql`DELETE FROM running_processes RETURNING chat_id AS "chatId", name`,
    });

    return ProcessStore.of({
      add: (id, { chatId, name }) =>
        sql`INSERT INTO running_processes (id, chat_id, name) VALUES (${id}, ${chatId}, ${name})`.pipe(
          Effect.asVoid,
          Effect.orDie,
        ),
      remove: (id) => sql`DELETE FROM running_processes WHERE id = ${id}`.pipe(Effect.asVoid, Effect.orDie),
      takeAll: Effect.orDie(takeAll()),
    });
  }),
);
